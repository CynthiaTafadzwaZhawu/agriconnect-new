const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const pool = require('./db');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json({ limit: '25mb' }));

const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
app.use('/uploads', express.static(uploadDir));

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const safeName = `${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    cb(null, safeName);
  },
});
const upload = multer({ storage, limits: { fileSize: 150 * 1024 * 1024 } });

function cleanNumber(val) {
  if (val === null || val === undefined || val === '') return 0;
  const cleaned = String(val).replace(/[^0-9.-]/g, '');
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

const DISTRICT_CODES = {
  chiredzi: 'CR',
  mwenezi: 'MW',
  chipinge: 'CP',
  beitbridge: 'BB',
  hurungwe: 'HR',
  binga: 'BN',
  nyaminyami: 'NY',
  mbire: 'MB',
  rushinga: 'RS',
  'mt. darwin': 'MD',
  'mt darwin': 'MD',
  murewa: 'MR',
  mudzi: 'MU',
  gwanda: 'GW',
  mutoko: 'MT',
  zvimba: 'ZV',
  kadoma: 'KD',
  marondera: 'MA',
};

function getDistrict2Code(district = '') {
  const key = String(district).trim().toLowerCase();
  if (DISTRICT_CODES[key]) return DISTRICT_CODES[key];
  const letters = key.replace(/[^a-z]/g, '').toUpperCase();
  return (letters.slice(0, 2) || 'AG').padEnd(2, 'X');
}

function getWardNumberStr(ward = '') {
  const m = String(ward).match(/(\d+)/);
  return m ? m[1] : '1';
}

async function initDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS farmers (
      id INT AUTO_INCREMENT PRIMARY KEY,
      client_uuid VARCHAR(64) NOT NULL UNIQUE,
      farmer_code VARCHAR(30) NOT NULL,
      first_name VARCHAR(100) NOT NULL,
      surname VARCHAR(100) NOT NULL,
      gender VARCHAR(20) DEFAULT 'Male',
      marital_status VARCHAR(30) DEFAULT 'Single',
      date_of_birth VARCHAR(20) NULL,
      national_id VARCHAR(50) NULL,
      farmer_type VARCHAR(50) DEFAULT 'Organic',
      ward VARCHAR(100) NULL,
      city VARCHAR(100) NULL,
      province VARCHAR(100) NULL,
      has_bank_details TINYINT(1) DEFAULT 0,
      bank_name VARCHAR(100) NULL,
      account_number VARCHAR(50) NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS farm_mappings (
      id INT AUTO_INCREMENT PRIMARY KEY,
      client_uuid VARCHAR(64) NOT NULL UNIQUE,
      farmer_code VARCHAR(30) NOT NULL,
      city VARCHAR(100) NULL,
      coordinates JSON NULL,
      point_count INT DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS purchases (
      id INT AUTO_INCREMENT PRIMARY KEY,
      client_uuid VARCHAR(64) NOT NULL UNIQUE,
      farmer_code VARCHAR(30) NOT NULL,
      city VARCHAR(100) NULL,
      lot_code VARCHAR(40) NULL,
      produce_name VARCHAR(100) NOT NULL,
      weight_kg DECIMAL(10, 2) NOT NULL,
      price_per_kg DECIMAL(10, 2) NOT NULL,
      total_payment DECIMAL(10, 2) NOT NULL,
      purchased_at VARCHAR(40) NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS trainings (
      id INT AUTO_INCREMENT PRIMARY KEY,
      client_uuid VARCHAR(64) NOT NULL UNIQUE,
      farmer_code VARCHAR(30) NOT NULL,
      city VARCHAR(100) NULL,
      topic VARCHAR(150) NOT NULL,
      trainer_name VARCHAR(100) NULL,
      training_date VARCHAR(40) NULL,
      notes TEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS surveys (
      id INT AUTO_INCREMENT PRIMARY KEY,
      client_uuid VARCHAR(64) NOT NULL UNIQUE,
      farmer_code VARCHAR(30) NOT NULL,
      city VARCHAR(100) NULL,
      survey_title VARCHAR(150) NULL,
      growth_stage VARCHAR(50) NULL,
      pest_pressure VARCHAR(50) NULL,
      answers JSON NULL,
      general_notes TEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS processing_batches (
      id INT AUTO_INCREMENT PRIMARY KEY,
      client_uuid VARCHAR(64) NOT NULL UNIQUE,
      batch_code VARCHAR(40) NOT NULL,
      bag_code VARCHAR(40) NULL,
      farmer_code VARCHAR(30) NULL,
      city VARCHAR(100) NULL,
      processing_center VARCHAR(120) NULL,
      processed_product VARCHAR(120) NULL,
      intake_weighing TINYINT(1) DEFAULT 0,
      quality_grading TINYINT(1) DEFAULT 0,
      milling_drying TINYINT(1) DEFAULT 0,
      packaging TINYINT(1) DEFAULT 0,
      package_weight_kg DECIMAL(10, 2) DEFAULT 0,
      package_unit VARCHAR(30) DEFAULT 'kg',
      dispatch_gmb TINYINT(1) DEFAULT 0,
      bag_status VARCHAR(40) DEFAULT 'OK',
      issue_note TEXT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);

  const alters = [
    'ALTER TABLE farmers ADD COLUMN province VARCHAR(100) NULL',
    'ALTER TABLE farmers ADD COLUMN gender VARCHAR(20) DEFAULT "Male"',
    'ALTER TABLE farmers ADD COLUMN marital_status VARCHAR(30) DEFAULT "Single"',
    'ALTER TABLE farmers ADD COLUMN cell_number VARCHAR(40) NULL',
    'ALTER TABLE farmers ADD COLUMN hectares DECIMAL(10, 2) DEFAULT 0',
    'ALTER TABLE farmers ADD COLUMN remarks VARCHAR(255) NULL',
    'ALTER TABLE farmers ADD COLUMN bank_name VARCHAR(100) NULL',
    'ALTER TABLE farmers ADD COLUMN account_number VARCHAR(50) NULL',
    'ALTER TABLE farm_mappings ADD COLUMN city VARCHAR(100) NULL',
    'ALTER TABLE purchases ADD COLUMN city VARCHAR(100) NULL',
    'ALTER TABLE purchases ADD COLUMN lot_code VARCHAR(40) NULL',
    'ALTER TABLE trainings ADD COLUMN city VARCHAR(100) NULL',
    'ALTER TABLE surveys ADD COLUMN city VARCHAR(100) NULL',
    'ALTER TABLE surveys ADD COLUMN survey_title VARCHAR(150) NULL',
    'ALTER TABLE surveys ADD COLUMN answers JSON NULL',
    'ALTER TABLE processing_batches ADD COLUMN city VARCHAR(100) NULL',
    'ALTER TABLE processing_batches ADD COLUMN processing_center VARCHAR(120) NULL',
    'ALTER TABLE processing_batches ADD COLUMN processed_product VARCHAR(120) NULL',
    'ALTER TABLE processing_batches ADD COLUMN package_unit VARCHAR(30) DEFAULT "kg"',
    'ALTER TABLE processing_batches ADD COLUMN bag_code VARCHAR(40) NULL',
    'ALTER TABLE processing_batches ADD COLUMN bag_status VARCHAR(40) DEFAULT "OK"',
    'ALTER TABLE processing_batches ADD COLUMN issue_note TEXT NULL',
  ];

  for (const sql of alters) {
    try {
      await pool.query(sql);
    } catch {
      // Ignore if column already exists
    }
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS input_catalog (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(120) NOT NULL UNIQUE,
      unit VARCHAR(40) DEFAULT 'kg',
      unit_cost DECIMAL(10, 2) DEFAULT 0
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS input_supplies (
      id INT AUTO_INCREMENT PRIMARY KEY,
      client_uuid VARCHAR(64) NOT NULL UNIQUE,
      farmer_code VARCHAR(30) NOT NULL,
      city VARCHAR(100) NULL,
      input_name VARCHAR(120) NOT NULL,
      quantity DECIMAL(10, 2) NOT NULL,
      unit VARCHAR(40) DEFAULT 'kg',
      unit_cost DECIMAL(10, 2) DEFAULT 0,
      total_value DECIMAL(12, 2) DEFAULT 0,
      supply_type VARCHAR(30) DEFAULT 'Grant',
      supplied_at VARCHAR(40) NULL,
      notes TEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_supply_farmer (farmer_code)
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS app_releases (
      id INT AUTO_INCREMENT PRIMARY KEY,
      version VARCHAR(30) NOT NULL,
      release_notes TEXT,
      file_name VARCHAR(255) NOT NULL,
      file_url VARCHAR(255) NOT NULL,
      file_size_mb DECIMAL(10, 2) DEFAULT 0,
      uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS processing_centers (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(120) NOT NULL UNIQUE,
      city VARCHAR(100) NOT NULL
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS purchase_bags (
      id INT AUTO_INCREMENT PRIMARY KEY,
      client_uuid VARCHAR(64) NOT NULL UNIQUE,
      bag_code VARCHAR(40) NOT NULL UNIQUE,
      purchase_uuid VARCHAR(64) NOT NULL,
      farmer_code VARCHAR(30) NOT NULL,
      city VARCHAR(100) NULL,
      produce_name VARCHAR(100) NOT NULL,
      bag_number INT NOT NULL,
      weight_kg DECIMAL(10, 2) NOT NULL,
      price_per_kg DECIMAL(10, 2) NOT NULL,
      bag_status VARCHAR(40) DEFAULT 'Bought',
      issue_note TEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_bag_code (bag_code),
      INDEX idx_bag_farmer (farmer_code)
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS locations (
      id INT AUTO_INCREMENT PRIMARY KEY,
      province VARCHAR(100) NOT NULL,
      city VARCHAR(100) NOT NULL,
      ward VARCHAR(100) NOT NULL,
      UNIQUE KEY unique_loc (province, city, ward)
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS products (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL UNIQUE,
      price_per_kg DECIMAL(10, 2) NOT NULL,
      active BOOLEAN DEFAULT TRUE
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS processed_products (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(120) NOT NULL UNIQUE,
      source_crop VARCHAR(100) NOT NULL,
      unit VARCHAR(30) DEFAULT 'Litres'
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS training_catalog (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(150) NOT NULL UNIQUE,
      description TEXT,
      material_content LONGTEXT NULL,
      material_file_name VARCHAR(255) NULL,
      material_file_url VARCHAR(255) NULL,
      material_file_type VARCHAR(100) NULL
    )
  `);

  const trainingAlters = [
    'ALTER TABLE training_catalog ADD COLUMN material_content LONGTEXT NULL',
    'ALTER TABLE training_catalog ADD COLUMN material_file_name VARCHAR(255) NULL',
    'ALTER TABLE training_catalog ADD COLUMN material_file_url VARCHAR(255) NULL',
    'ALTER TABLE training_catalog ADD COLUMN material_file_type VARCHAR(100) NULL',
  ];
  for (const sql of trainingAlters) {
    try {
      await pool.query(sql);
    } catch {
      // Ignore if exists
    }
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS field_agents (
      id INT AUTO_INCREMENT PRIMARY KEY,
      username VARCHAR(60) NOT NULL UNIQUE,
      password VARCHAR(60) NOT NULL,
      full_name VARCHAR(100) NOT NULL,
      province VARCHAR(100) NOT NULL,
      city VARCHAR(100) NOT NULL
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS survey_templates (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(150) NOT NULL UNIQUE,
      questions JSON NOT NULL
    )
  `);

  const [[{ locCount }]] = await pool.query('SELECT COUNT(*) AS locCount FROM locations');
  if (locCount === 0) {
    await pool.query(`
      INSERT IGNORE INTO locations (province, city, ward) VALUES
      ('Mashonaland East', 'Murewa', 'Ward 1 - Murewa Centre'),
      ('Mashonaland East', 'Murewa', 'Ward 4 - Nyadire'),
      ('Mashonaland West', 'Kadoma', 'Ward 2 - Rimuka'),
      ('Mashonaland West', 'Kadoma', 'Ward 5 - Eiffel Flats')
    `);
  }

  const [[{ inputCount }]] = await pool.query('SELECT COUNT(*) AS inputCount FROM input_catalog');
  if (inputCount === 0) {
    await pool.query(`
      INSERT IGNORE INTO input_catalog (name, unit, unit_cost) VALUES
      ('Rosella Seed', 'kg', 12.00),
      ('Chilli Seedlings', 'Seedlings', 0.02),
      ('Organic Compost', '50kg Bags', 15.00),
      ('Bio-Pesticide', 'Litres', 8.50)
    `);
  }

  const [[{ centerCount }]] = await pool.query('SELECT COUNT(*) AS centerCount FROM processing_centers');
  if (centerCount === 0) {
    await pool.query(`
      INSERT IGNORE INTO processing_centers (name, city) VALUES
      ('Kadoma Central Processing Center', 'Kadoma'),
      ('Murewa Processing Depot', 'Murewa')
    `);
  }

  const [[{ prodCount }]] = await pool.query('SELECT COUNT(*) AS prodCount FROM products');
  if (prodCount === 0) {
    await pool.query(`
      INSERT IGNORE INTO products (name, price_per_kg) VALUES
      ('Rosella', 2.50),
      ('Marula', 1.80),
      ('Birds Eye Chillies', 2.00)
    `);
  }

  const [[{ procProdCount }]] = await pool.query('SELECT COUNT(*) AS procProdCount FROM processed_products');
  if (procProdCount === 0) {
    await pool.query(`
      INSERT IGNORE INTO processed_products (name, source_crop, unit) VALUES
      ('Rosella Oil', 'Rosella', 'Litres'),
      ('Dried Rosella Tea', 'Rosella', 'kg'),
      ('Marula Oil', 'Marula', 'Litres'),
      ('Baobab Powder', 'Baobab', 'kg')
    `);
  }

  const [[{ agentCount }]] = await pool.query('SELECT COUNT(*) AS agentCount FROM field_agents');
  if (agentCount === 0) {
    await pool.query(`
      INSERT IGNORE INTO field_agents (username, password, full_name, province, city) VALUES
      ('murewa', '1234', 'Murewa Phone', 'Mashonaland East', 'Murewa'),
      ('kadoma', '1234', 'Kadoma Phone', 'Mashonaland West', 'Kadoma')
    `);
  }
}

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', message: 'Backend & MySQL connected' });
  } catch (err) {
    res.status(500).json({ status: 'error', error: err.message });
  }
});

// ================= APP RELEASES & LATEST APK DOWNLOAD =================
app.get('/api/app-version', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM app_releases ORDER BY id DESC');
    res.json({ latest: rows[0] || null, history: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/app-releases', upload.single('apk'), async (req, res) => {
  const { version, release_notes } = req.body;
  if (!req.file || !version) {
    return res.status(400).json({ error: 'Version number and APK file are required.' });
  }
  const sizeMb = (req.file.size / (1024 * 1024)).toFixed(2);
  try {
    await pool.query(
      `INSERT INTO app_releases (version, release_notes, file_name, file_url, file_size_mb)
       VALUES (?, ?, ?, ?, ?)`,
      [version.trim(), release_notes || '', req.file.originalname, `/uploads/${req.file.filename}`, sizeMb]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/app-releases/:id', async (req, res) => {
  await pool.query('DELETE FROM app_releases WHERE id = ?', [req.params.id]);
  res.json({ success: true });
});

app.get('/download/latest.apk', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM app_releases ORDER BY id DESC LIMIT 1');
    if (rows.length === 0) return res.redirect('/app/');
    const latest = rows[0];
    const filePath = path.join(__dirname, latest.file_url);
    if (!fs.existsSync(filePath)) return res.redirect('/app/');
    res.download(filePath, `AgriConnect-v${latest.version}.apk`);
  } catch (err) {
    res.status(500).send(err.message);
  }
});

// ================= MOBILE LOGIN & CONFIG =================
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  try {
    const [agents] = await pool.query(
      'SELECT id, username, full_name, province, city FROM field_agents WHERE username = ? AND password = ?',
      [(username || '').trim().toLowerCase(), password]
    );
    if (agents.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid username or password' });
    }
    const agent = agents[0];

    const [wards] = await pool.query('SELECT * FROM locations WHERE city = ? ORDER BY ward ASC', [agent.city]);
    const [products] = await pool.query('SELECT * FROM products WHERE active = 1 ORDER BY name ASC');
    const [processedProducts] = await pool.query('SELECT * FROM processed_products ORDER BY name ASC');
    const [processingCenters] = await pool.query('SELECT * FROM processing_centers ORDER BY name ASC');
    const [inputCatalog] = await pool.query('SELECT * FROM input_catalog ORDER BY name ASC');
    const [trainings] = await pool.query('SELECT * FROM training_catalog ORDER BY title ASC');
    const [farmers] = await pool.query('SELECT * FROM farmers WHERE city = ? ORDER BY created_at DESC', [agent.city]);
    const [surveyTemplates] = await pool.query('SELECT * FROM survey_templates ORDER BY title ASC');
    const [bags] = await pool.query('SELECT * FROM purchase_bags WHERE city = ? ORDER BY created_at DESC LIMIT 200', [agent.city]);

    res.json({
      success: true,
      agent,
      config: { wards, products, processedProducts, processingCenters, inputCatalog, trainings, farmers, surveyTemplates, bags },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/mobile-config', async (req, res) => {
  const { city } = req.query;
  try {
    const [wards] = await pool.query('SELECT * FROM locations WHERE city = ? ORDER BY ward ASC', [city || '']);
    const [products] = await pool.query('SELECT * FROM products WHERE active = 1 ORDER BY name ASC');
    const [processedProducts] = await pool.query('SELECT * FROM processed_products ORDER BY name ASC');
    const [processingCenters] = await pool.query('SELECT * FROM processing_centers ORDER BY name ASC');
    const [inputCatalog] = await pool.query('SELECT * FROM input_catalog ORDER BY name ASC');
    const [trainings] = await pool.query('SELECT * FROM training_catalog ORDER BY title ASC');
    const [farmers] = await pool.query('SELECT * FROM farmers WHERE city = ? ORDER BY created_at DESC', [city || '']);
    const [surveyTemplates] = await pool.query('SELECT * FROM survey_templates ORDER BY title ASC');
    const [bags] = await pool.query('SELECT * FROM purchase_bags WHERE city = ? ORDER BY created_at DESC LIMIT 200', [city || '']);

    res.json({ wards, products, processedProducts, processingCenters, inputCatalog, trainings, farmers, surveyTemplates, bags });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ================= HQ ADMIN CONSOLE ENDPOINTS =================
app.get('/api/admin/config', async (req, res) => {
  try {
    const [locations] = await pool.query('SELECT * FROM locations ORDER BY province, city, ward');
    const [products] = await pool.query('SELECT * FROM products ORDER BY name');
    const [processedProducts] = await pool.query('SELECT * FROM processed_products ORDER BY name');
    const [processingCenters] = await pool.query('SELECT * FROM processing_centers ORDER BY city, name');
    const [inputCatalog] = await pool.query('SELECT * FROM input_catalog ORDER BY name');
    const [trainings] = await pool.query('SELECT * FROM training_catalog ORDER BY title');
    const [agents] = await pool.query('SELECT id, username, password, full_name, province, city FROM field_agents ORDER BY city');
    const [surveyTemplates] = await pool.query('SELECT * FROM survey_templates ORDER BY title ASC');
    const [appReleases] = await pool.query('SELECT * FROM app_releases ORDER BY id DESC');

    res.json({
      locations, products, processedProducts, processingCenters,
      inputCatalog, trainings, agents, surveyTemplates, appReleases,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/inputs', async (req, res) => {
  const { name, unit, unit_cost } = req.body;
  try {
    await pool.query(
      `INSERT INTO input_catalog (name, unit, unit_cost) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE unit = VALUES(unit), unit_cost = VALUES(unit_cost)`,
      [name.trim(), (unit || 'kg').trim(), Number(unit_cost || 0)]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/inputs/:id', async (req, res) => {
  await pool.query('DELETE FROM input_catalog WHERE id = ?', [req.params.id]);
  res.json({ success: true });
});

app.post('/api/admin/processing-centers', async (req, res) => {
  const { name, city } = req.body;
  try {
    await pool.query(
      `INSERT INTO processing_centers (name, city) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE city = VALUES(city)`,
      [name.trim(), city.trim()]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/processing-centers/:id', async (req, res) => {
  await pool.query('DELETE FROM processing_centers WHERE id = ?', [req.params.id]);
  res.json({ success: true });
});

app.post('/api/admin/products', async (req, res) => {
  const { name, price_per_kg } = req.body;
  try {
    await pool.query(
      `INSERT INTO products (name, price_per_kg) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE price_per_kg = VALUES(price_per_kg), active = 1`,
      [name.trim(), Number(price_per_kg || 0)]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/admin/products/price', async (req, res) => {
  const { id, price_per_kg } = req.body;
  try {
    await pool.query('UPDATE products SET price_per_kg = ? WHERE id = ?', [Number(price_per_kg), id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/products/:id', async (req, res) => {
  await pool.query('DELETE FROM products WHERE id = ?', [req.params.id]);
  res.json({ success: true });
});

app.post('/api/admin/processed-products', async (req, res) => {
  const { name, source_crop, unit } = req.body;
  try {
    await pool.query(
      `INSERT INTO processed_products (name, source_crop, unit) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE source_crop = VALUES(source_crop), unit = VALUES(unit)`,
      [name.trim(), source_crop.trim(), (unit || 'Litres').trim()]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/processed-products/:id', async (req, res) => {
  await pool.query('DELETE FROM processed_products WHERE id = ?', [req.params.id]);
  res.json({ success: true });
});

app.post('/api/admin/locations', async (req, res) => {
  const { province, city, ward } = req.body;
  try {
    await pool.query(
      'INSERT IGNORE INTO locations (province, city, ward) VALUES (?, ?, ?)',
      [province.trim(), city.trim(), ward.trim()]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/locations/:id', async (req, res) => {
  await pool.query('DELETE FROM locations WHERE id = ?', [req.params.id]);
  res.json({ success: true });
});

app.post('/api/admin/trainings', upload.single('file'), async (req, res) => {
  const { title, material_content } = req.body;
  const fileName = req.file ? req.file.originalname : null;
  const fileUrl = req.file ? `/uploads/${req.file.filename}` : null;
  const fileType = req.file ? req.file.mimetype : null;

  try {
    await pool.query(
      `INSERT INTO training_catalog (title, material_content, material_file_name, material_file_url, material_file_type)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         material_content = VALUES(material_content),
         material_file_name = COALESCE(VALUES(material_file_name), material_file_name),
         material_file_url = COALESCE(VALUES(material_file_url), material_file_url),
         material_file_type = COALESCE(VALUES(material_file_type), material_file_type)`,
      [title.trim(), material_content || '', fileName, fileUrl, fileType]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/trainings/:id', async (req, res) => {
  await pool.query('DELETE FROM training_catalog WHERE id = ?', [req.params.id]);
  res.json({ success: true });
});

app.post('/api/admin/agents', async (req, res) => {
  const { username, password, province, city } = req.body;
  try {
    const cleanCity = city.trim();
    const deviceLabel = `${cleanCity} Phone`;
    await pool.query(
      `INSERT INTO field_agents (username, password, full_name, province, city)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE password = VALUES(password), full_name = VALUES(full_name), province = VALUES(province), city = VALUES(city)`,
      [username.trim().toLowerCase(), password, deviceLabel, province.trim(), cleanCity]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/agents/:id', async (req, res) => {
  await pool.query('DELETE FROM field_agents WHERE id = ?', [req.params.id]);
  res.json({ success: true });
});

app.post('/api/admin/surveys', async (req, res) => {
  const { title, questions } = req.body;
  try {
    await pool.query(
      `INSERT INTO survey_templates (title, questions) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE questions = VALUES(questions)`,
      [title.trim(), JSON.stringify(questions || [])]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/surveys/:id', async (req, res) => {
  await pool.query('DELETE FROM survey_templates WHERE id = ?', [req.params.id]);
  res.json({ success: true });
});

app.put('/api/admin/bags/flag', async (req, res) => {
  const { bag_code, bag_status, issue_note } = req.body;
  try {
    await pool.query(
      'UPDATE purchase_bags SET bag_status = ?, issue_note = ? WHERE bag_code = ?',
      [bag_status || 'Error / Rejected', issue_note || '', bag_code]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ================= BULK EXCEL IMPORT ENDPOINT =================
app.post('/api/admin/import', async (req, res) => {
  const { type, rows = [], defaultCrop = 'Birds Eye Chillies', quantityTarget = 'buying' } = req.body;
  if (!type || !Array.isArray(rows) || rows.length === 0) {
    return res.status(400).json({ error: 'Import type and non-empty rows are required.' });
  }

  const conn = await pool.getConnection();
  let importedFarmers = 0;
  let importedRecords = 0;

  try {
    await conn.beginTransaction();

    // Pre-fetch counts per district+ward for generating AMW5-0001 codes if missing
    const seqMap = {};

    const nextGrowerCode = async (district, ward) => {
      const d2 = getDistrict2Code(district);
      const wNum = getWardNumberStr(ward);
      const key = `A${d2}${wNum}`;
      if (!seqMap[key]) {
        const [[{ cnt }]] = await conn.query(
          'SELECT COUNT(*) AS cnt FROM farmers WHERE farmer_code LIKE ?',
          [`${key}-%`]
        );
        seqMap[key] = cnt;
      }
      seqMap[key] += 1;
      return `${key}-${String(seqMap[key]).padStart(4, '0')}`;
    };

    if (type === 'consolidated') {
      for (const r of rows) {
        const rawCode = String(r.farmer_code || '').trim();
        const province = String(r.province || '').trim();
        const district = String(r.city || '').trim();
        const wardRaw = String(r.ward || '').trim();

        // Skip TOTAL / empty summary rows
        if (province.toUpperCase() === 'TOTAL' || (!rawCode && !r.first_name && !district)) continue;

        const wardFormatted = wardRaw ? (wardRaw.toLowerCase().includes('ward') ? wardRaw : `Ward ${wardRaw}`) : '';

        // 1. Auto-register Province -> District -> Ward
        if (province && district && wardFormatted) {
          await conn.query(
            'INSERT IGNORE INTO locations (province, city, ward) VALUES (?, ?, ?)',
            [province, district, wardFormatted]
          );
        }

        // 2. Determine Grower Code (keep existing like AMW1-0001, or generate using company formula)
        const farmerCode = rawCode || (await nextGrowerCode(district, wardRaw));
        const firstName = String(r.first_name || r.remarks || 'Group Plot').trim();
        const surname = String(r.surname || (r.first_name ? '' : 'IRRB')).trim();
        const gender = String(r.gender || '').trim().toLowerCase() === 'female' ? 'Female' : 'Male';
        const hectares = cleanNumber(r.hectares);

        await conn.query(
          `INSERT INTO farmers
          (client_uuid, farmer_code, first_name, surname, gender, marital_status, date_of_birth, national_id, cell_number, hectares, remarks, farmer_type, ward, city, province, has_bank_details, bank_name, account_number)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON DUPLICATE KEY UPDATE
            first_name = VALUES(first_name),
            surname = VALUES(surname),
            cell_number = COALESCE(NULLIF(VALUES(cell_number), ''), cell_number),
            hectares = IF(VALUES(hectares) > 0, VALUES(hectares), hectares),
            remarks = COALESCE(NULLIF(VALUES(remarks), ''), remarks),
            ward = COALESCE(NULLIF(VALUES(ward), ''), ward),
            city = COALESCE(NULLIF(VALUES(city), ''), city)`,
          [
            crypto.randomUUID(),
            farmerCode,
            firstName,
            surname,
            gender,
            String(r.marital_status || 'Single').trim(),
            String(r.date_of_birth || '').trim(),
            String(r.national_id || 'N/A').trim(),
            String(r.cell_number || '').trim(),
            hectares,
            String(r.remarks || '').trim(),
            ['Organic', 'Inorganic', 'Both'].includes(r.farmer_type) ? r.farmer_type : 'Organic',
            wardFormatted,
            district,
            province,
            r.bank_name || r.account_number ? 1 : 0,
            r.bank_name || null,
            r.account_number || null,
          ]
        );
        importedFarmers++;

        // 3. Auto-populate Buying OR Input Supply from Quantity & Value
        const qty = cleanNumber(r.quantity);
        const val = cleanNumber(r.value);
        if (qty > 0 || val > 0) {
          const unitRate = qty > 0 && val > 0 ? Number((val / qty).toFixed(4)) : 0;
          if (quantityTarget === 'inputs') {
            await conn.query(
              `INSERT INTO input_supplies (client_uuid, farmer_code, city, input_name, quantity, unit, unit_cost, total_value, supply_type, supplied_at, notes)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                crypto.randomUUID(),
                farmerCode,
                district,
                defaultCrop || 'Seedlings',
                qty,
                'Units',
                unitRate,
                val,
                'Grant',
                new Date().toISOString().slice(0, 10),
                String(r.remarks || '').trim(),
              ]
            );
          } else {
            await conn.query(
              `INSERT INTO purchases (client_uuid, farmer_code, city, produce_name, weight_kg, price_per_kg, total_payment, purchased_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                crypto.randomUUID(),
                farmerCode,
                district,
                defaultCrop || 'Birds Eye Chillies',
                qty,
                unitRate,
                val,
                new Date().toISOString().slice(0, 10),
              ]
            );
          }
          importedRecords++;
        }
      }
      await conn.commit();
      return res.json({
        success: true,
        importedCount: importedFarmers,
        details: `${importedFarmers} farmers & ${importedRecords} ${quantityTarget} records imported`,
      });
    }

    if (type === 'farmers') {
      for (const r of rows) {
        if (String(r.province || '').toUpperCase() === 'TOTAL') continue;
        if (!r.first_name && !r.surname && !r.farmer_code) continue;
        const city = String(r.city || 'Kadoma').trim();
        const code = String(r.farmer_code || '').trim() || (await nextGrowerCode(city, r.ward || '1'));
        const wardRaw = String(r.ward || '').trim();
        const wardFormatted = wardRaw ? (wardRaw.toLowerCase().includes('ward') ? wardRaw : `Ward ${wardRaw}`) : '';

        if (r.province && city && wardFormatted) {
          await conn.query('INSERT IGNORE INTO locations (province, city, ward) VALUES (?, ?, ?)', [String(r.province).trim(), city, wardFormatted]);
        }

        await conn.query(
          `INSERT INTO farmers
          (client_uuid, farmer_code, first_name, surname, gender, marital_status, date_of_birth, national_id, cell_number, hectares, remarks, farmer_type, ward, city, province, has_bank_details, bank_name, account_number)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON DUPLICATE KEY UPDATE
            first_name = VALUES(first_name),
            surname = VALUES(surname),
            ward = VALUES(ward),
            city = VALUES(city)`,
          [
            crypto.randomUUID(), code, String(r.first_name || 'Group').trim(), String(r.surname || '').trim(),
            String(r.gender || '').toLowerCase() === 'female' ? 'Female' : 'Male',
            String(r.marital_status || 'Single').trim(), String(r.date_of_birth || '').trim(),
            String(r.national_id || 'N/A').trim(), String(r.cell_number || '').trim(),
            cleanNumber(r.hectares), String(r.remarks || '').trim(),
            ['Organic', 'Inorganic', 'Both'].includes(r.farmer_type) ? r.farmer_type : 'Organic',
            wardFormatted, city, String(r.province || '').trim(),
            r.bank_name || r.account_number ? 1 : 0, r.bank_name || null, r.account_number || null,
          ]
        );
        importedRecords++;
      }
    } else if (type === 'buying') {
      for (const r of rows) {
        const w = cleanNumber(r.weight_kg);
        const tot = cleanNumber(r.total_payment);
        if (!r.farmer_code || (w <= 0 && tot <= 0)) continue;
        const p = cleanNumber(r.price_per_kg) || (w > 0 && tot > 0 ? Number((tot / w).toFixed(4)) : 0);
        const finalTot = tot > 0 ? tot : Number((w * p).toFixed(2));
        await conn.query(
          `INSERT INTO purchases (client_uuid, farmer_code, city, produce_name, weight_kg, price_per_kg, total_payment, purchased_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            crypto.randomUUID(), String(r.farmer_code).trim(), String(r.city || '').trim(),
            String(r.produce_name || defaultCrop || 'Rosella').trim(), w, p, finalTot,
            r.purchased_at ? String(r.purchased_at) : new Date().toISOString().slice(0, 10),
          ]
        );
        importedRecords++;
      }
    } else if (type === 'trainings') {
      for (const r of rows) {
        if (!r.farmer_code || !r.topic) continue;
        await conn.query(
          `INSERT INTO trainings (client_uuid, farmer_code, city, topic, trainer_name, training_date, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            crypto.randomUUID(), String(r.farmer_code).trim(), String(r.city || '').trim(),
            String(r.topic).trim(), String(r.trainer_name || '').trim(),
            String(r.training_date || new Date().toISOString().slice(0, 10)).trim(), String(r.notes || '').trim(),
          ]
        );
        importedRecords++;
      }
    } else if (type === 'inputs') {
      for (const r of rows) {
        const qty = cleanNumber(r.quantity);
        if (!r.farmer_code || qty <= 0) continue;
        const val = cleanNumber(r.total_value);
        const cost = cleanNumber(r.unit_cost) || (qty > 0 && val > 0 ? Number((val / qty).toFixed(4)) : 0);
        const finalVal = val > 0 ? val : Number((qty * cost).toFixed(2));
        await conn.query(
          `INSERT INTO input_supplies (client_uuid, farmer_code, city, input_name, quantity, unit, unit_cost, total_value, supply_type, supplied_at, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            crypto.randomUUID(), String(r.farmer_code).trim(), String(r.city || '').trim(),
            String(r.input_name || 'Seedlings').trim(), qty, String(r.unit || 'kg').trim(),
            cost, finalVal, String(r.supply_type || 'Grant').trim(),
            String(r.supplied_at || new Date().toISOString().slice(0, 10)).trim(), String(r.notes || '').trim(),
          ]
        );
        importedRecords++;
      }
    }

    await conn.commit();
    res.json({ success: true, importedCount: importedRecords });
  } catch (err) {
    await conn.rollback();
    console.error('Import Error:', err);
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

// ================= OFFLINE-TO-ONLINE SYNC =================
app.post('/api/sync', async (req, res) => {
  const {
    farmers = [],
    mappings = [],
    purchases = [],
    trainings = [],
    surveys = [],
    processing = [],
    inputSupplies = [],
  } = req.body;

  const syncedUuids = [];
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    for (const f of farmers) {
      await conn.query(
        `INSERT IGNORE INTO farmers 
        (client_uuid, farmer_code, first_name, surname, gender, marital_status, date_of_birth, national_id, cell_number, hectares, remarks, farmer_type, ward, city, province, has_bank_details, bank_name, account_number)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          f.client_uuid, f.farmer_code, f.first_name, f.surname,
          f.gender || 'Male', f.marital_status || 'Single', f.date_of_birth || '',
          f.national_id, f.cell_number || '', cleanNumber(f.hectares), f.remarks || '',
          f.farmer_type || 'Organic', f.ward || '', f.city || '', f.province || '',
          f.has_bank_details ? 1 : 0, f.bank_name || null, f.account_number || null,
        ]
      );
      syncedUuids.push(f.client_uuid);
    }

    for (const m of mappings) {
      await conn.query(
        `INSERT IGNORE INTO farm_mappings (client_uuid, farmer_code, city, coordinates, point_count)
         VALUES (?, ?, ?, ?, ?)`,
        [m.client_uuid, m.farmer_code, m.city || '', JSON.stringify(m.coordinates || []), m.point_count || 0]
      );
      syncedUuids.push(m.client_uuid);
    }

    for (const p of purchases) {
      await conn.query(
        `INSERT IGNORE INTO purchases (client_uuid, farmer_code, city, lot_code, produce_name, weight_kg, price_per_kg, total_payment, purchased_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          p.client_uuid, p.farmer_code, p.city || '', p.lot_code || null,
          p.produce_name || 'Rosella', p.weight_kg, p.price_per_kg, p.total_payment,
          p.purchased_at || new Date().toISOString(),
        ]
      );

      if (Array.isArray(p.bags_detail)) {
        for (const b of p.bags_detail) {
          await conn.query(
            `INSERT IGNORE INTO purchase_bags
            (client_uuid, bag_code, purchase_uuid, farmer_code, city, produce_name, bag_number, weight_kg, price_per_kg)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              b.client_uuid || `${p.client_uuid}-B${b.bag_number}`, b.bag_code, p.client_uuid,
              p.farmer_code, p.city || '', p.produce_name || 'Rosella', b.bag_number, b.weight_kg, p.price_per_kg,
            ]
          );
        }
      }

      syncedUuids.push(p.client_uuid);
    }

    for (const inp of inputSupplies) {
      await conn.query(
        `INSERT IGNORE INTO input_supplies
        (client_uuid, farmer_code, city, input_name, quantity, unit, unit_cost, total_value, supply_type, supplied_at, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          inp.client_uuid, inp.farmer_code, inp.city || '', inp.input_name,
          inp.quantity, inp.unit || 'kg', inp.unit_cost || 0, inp.total_value || 0,
          inp.supply_type || 'Grant', inp.supplied_at || new Date().toISOString(), inp.notes || '',
        ]
      );
      syncedUuids.push(inp.client_uuid);
    }

    for (const t of trainings) {
      await conn.query(
        `INSERT IGNORE INTO trainings (client_uuid, farmer_code, city, topic, trainer_name, training_date, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [t.client_uuid, t.farmer_code, t.city || '', t.topic, t.trainer_name || '', t.training_date || '', t.notes || '']
      );
      syncedUuids.push(t.client_uuid);
    }

    for (const s of surveys) {
      await conn.query(
        `INSERT IGNORE INTO surveys (client_uuid, farmer_code, city, survey_title, growth_stage, pest_pressure, answers, general_notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          s.client_uuid, s.farmer_code, s.city || '', s.survey_title || 'General Crop Survey',
          s.growth_stage || 'N/A', s.pest_pressure || 'None', JSON.stringify(s.answers || {}), s.general_notes || '',
        ]
      );
      syncedUuids.push(s.client_uuid);
    }

    for (const pr of processing) {
      await conn.query(
        `INSERT INTO processing_batches 
         (client_uuid, batch_code, bag_code, farmer_code, city, processing_center, processed_product, intake_weighing, quality_grading, milling_drying, packaging, package_weight_kg, package_unit, dispatch_gmb, bag_status, issue_note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           bag_code = VALUES(bag_code), processing_center = VALUES(processing_center),
           processed_product = VALUES(processed_product), intake_weighing = VALUES(intake_weighing),
           quality_grading = VALUES(quality_grading), milling_drying = VALUES(milling_drying),
           packaging = VALUES(packaging), package_weight_kg = VALUES(package_weight_kg),
           package_unit = VALUES(package_unit), dispatch_gmb = VALUES(dispatch_gmb),
           bag_status = VALUES(bag_status), issue_note = VALUES(issue_note)`,
        [
          pr.client_uuid, pr.batch_code, pr.bag_code || null, pr.farmer_code || '', pr.city || '',
          pr.processing_center || 'Central Processing Center', pr.processed_product || 'Rosella Oil',
          pr.intake_weighing ? 1 : 0, pr.quality_grading ? 1 : 0, pr.milling_drying ? 1 : 0,
          pr.packaging ? 1 : 0, pr.package_weight_kg || 0, pr.package_unit || 'kg',
          pr.dispatch_gmb ? 1 : 0, pr.bag_status || 'OK', pr.issue_note || null,
        ]
      );

      if (pr.bag_code) {
        const nextBagStatus =
          pr.bag_status === 'Error' ? 'Error / Rejected' : pr.dispatch_gmb ? 'Dispatched' : 'Processed';
        await conn.query(
          'UPDATE purchase_bags SET bag_status = ?, issue_note = COALESCE(NULLIF(?, ""), issue_note) WHERE bag_code = ?',
          [nextBagStatus, pr.issue_note || '', pr.bag_code]
        );
      }

      syncedUuids.push(pr.client_uuid);
    }

    await conn.commit();
    res.json({ success: true, syncedUuids });
  } catch (err) {
    await conn.rollback();
    console.error('Sync Error:', err);
    res.status(500).json({ success: false, error: err.message });
  } finally {
    conn.release();
  }
});

app.get('/api/dashboard', async (req, res) => {
  const { city } = req.query;
  const hasCity = city && city !== 'ALL';

  try {
    const [farmers] = hasCity
      ? await pool.query('SELECT * FROM farmers WHERE city = ? ORDER BY created_at DESC', [city])
      : await pool.query('SELECT * FROM farmers ORDER BY created_at DESC');

    const [mappings] = await pool.query(
      `SELECT m.*, f.first_name, f.surname, f.ward, COALESCE(NULLIF(m.city,''), f.city) AS resolved_city
       FROM farm_mappings m
       LEFT JOIN farmers f ON m.farmer_code = f.farmer_code
       ${hasCity ? "WHERE COALESCE(NULLIF(m.city,''), f.city) = ?" : ''}
       ORDER BY m.created_at DESC`,
      hasCity ? [city] : []
    );

    const [purchases] = await pool.query(
      `SELECT p.*, f.first_name, f.surname, f.ward, COALESCE(NULLIF(p.city,''), f.city) AS resolved_city
       FROM purchases p
       LEFT JOIN farmers f ON p.farmer_code = f.farmer_code
       ${hasCity ? "WHERE COALESCE(NULLIF(p.city,''), f.city) = ?" : ''}
       ORDER BY p.created_at DESC`,
      hasCity ? [city] : []
    );

    const [bags] = await pool.query(
      `SELECT b.*, f.first_name, f.surname, f.ward, f.national_id, COALESCE(NULLIF(b.city,''), f.city) AS resolved_city
       FROM purchase_bags b
       LEFT JOIN farmers f ON b.farmer_code = f.farmer_code
       ${hasCity ? "WHERE COALESCE(NULLIF(b.city,''), f.city) = ?" : ''}
       ORDER BY b.created_at DESC`,
      hasCity ? [city] : []
    );

    const [inputSupplies] = await pool.query(
      `SELECT i.*, f.first_name, f.surname, f.ward, COALESCE(NULLIF(i.city,''), f.city) AS resolved_city
       FROM input_supplies i
       LEFT JOIN farmers f ON i.farmer_code = f.farmer_code
       ${hasCity ? "WHERE COALESCE(NULLIF(i.city,''), f.city) = ?" : ''}
       ORDER BY i.created_at DESC`,
      hasCity ? [city] : []
    );

    const [trainings] = await pool.query(
      `SELECT t.*, f.first_name, f.surname, f.ward, COALESCE(NULLIF(t.city,''), f.city) AS resolved_city
       FROM trainings t
       LEFT JOIN farmers f ON t.farmer_code = f.farmer_code
       ${hasCity ? "WHERE COALESCE(NULLIF(t.city,''), f.city) = ?" : ''}
       ORDER BY t.created_at DESC`,
      hasCity ? [city] : []
    );

    const [surveys] = await pool.query(
      `SELECT s.*, f.first_name, f.surname, f.ward, COALESCE(NULLIF(s.city,''), f.city) AS resolved_city
       FROM surveys s
       LEFT JOIN farmers f ON s.farmer_code = f.farmer_code
       ${hasCity ? "WHERE COALESCE(NULLIF(s.city,''), f.city) = ?" : ''}
       ORDER BY s.created_at DESC`,
      hasCity ? [city] : []
    );

    const [processing] = hasCity
      ? await pool.query('SELECT * FROM processing_batches WHERE city = ? ORDER BY updated_at DESC', [city])
      : await pool.query('SELECT * FROM processing_batches ORDER BY updated_at DESC');

    const [cities] = await pool.query('SELECT DISTINCT city FROM locations ORDER BY city');

    const totalWeightKg = purchases.reduce((sum, p) => sum + Number(p.weight_kg || 0), 0);
    const totalSpentUsd = purchases.reduce((sum, p) => sum + Number(p.total_payment || 0), 0);

    res.json({
      cities: cities.map((c) => c.city),
      analytics: {
        totalFarmers: farmers.length,
        totalMappings: mappings.length,
        totalPurchases: purchases.length,
        totalBags: bags.length,
        totalInputs: inputSupplies.length,
        totalWeightKg,
        totalSpentUsd,
        totalTrainings: trainings.length,
        totalSurveys: surveys.length,
        totalBatches: processing.length,
      },
      farmers,
      mappings,
      purchases,
      bags,
      inputSupplies,
      trainings,
      surveys,
      processing,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const mobileDist = path.join(__dirname, '../mobile-app/dist');
const webDist = path.join(__dirname, '../admin-web/dist');

app.use('/app', express.static(mobileDist));
app.use('/app', (req, res) => {
  res.sendFile(path.join(mobileDist, 'index.html'));
});

app.use('/', express.static(webDist));
app.use((req, res, next) => {
  if (req.path.startsWith('/api') || req.path.startsWith('/uploads') || req.path.startsWith('/app') || req.path.startsWith('/download')) {
    return next();
  }
  res.sendFile(path.join(webDist, 'index.html'));
});

const PORT = process.env.PORT || 5000;
initDatabase()
  .then(() => {
    app.listen(PORT, () => console.log(`AgriConnect API running on http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error('Database init failed:', err);
  });