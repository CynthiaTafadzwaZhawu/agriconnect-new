function calculateAge(dobStr) {
  if (!dobStr) return null;
  let day, month, year;
  if (dobStr.includes('/')) {
    const parts = dobStr.split('/');
    if (parts.length !== 3) return null;
    [day, month, year] = parts.map(Number);
  } else if (dobStr.includes('-')) {
    const parts = dobStr.split('-');
    if (parts.length !== 3) return null;
    [year, month, day] = parts.map(Number);
  } else {
    return null;
  }
  if (!year || !month || !day) return null;
  const today = new Date();
  let age = today.getFullYear() - year;
  const mDiff = today.getMonth() + 1 - month;
  if (mDiff < 0 || (mDiff === 0 && today.getDate() < day)) age--;
  return age >= 0 && age < 120 ? age : null;
}

function DonutChart({ title, segments }) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="card" style={{ marginBottom: 0 }}>
      <h3>{title}</h3>
      <div className="donut-wrap">
        <svg width="116" height="116" viewBox="0 0 116 116">
          <circle cx="58" cy="58" r={radius} fill="none" stroke="#e5e7eb" strokeWidth="18" />
          {total > 0 &&
            segments.map((seg) => {
              const frac = seg.value / total;
              const dash = frac * circumference;
              const el = (
                <circle
                  key={seg.label}
                  cx="58"
                  cy="58"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="18"
                  strokeDasharray={`${dash} ${circumference - dash}`}
                  strokeDashoffset={-offset}
                  transform="rotate(-90 58 58)"
                />
              );
              offset += dash;
              return el;
            })}
          <text x="58" y="55" textAnchor="middle" fontSize="18" fontWeight="800" fill="#111827">
            {total}
          </text>
          <text x="58" y="70" textAnchor="middle" fontSize="10" fill="#6b7280">
            TOTAL
          </text>
        </svg>

        <div className="donut-legend">
          {segments.map((seg) => {
            const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
            return (
              <div key={seg.label} className="legend-item">
                <span className="legend-left">
                  <span className="legend-dot" style={{ background: seg.color }} />
                  {seg.label}
                </span>
                <span>{seg.value} ({pct}%)</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function VerticalBarChart({ title, items }) {
  const maxVal = Math.max(...items.map((i) => i.value), 1);
  return (
    <div className="card" style={{ marginBottom: 0 }}>
      <h3>{title}</h3>
      <div className="vbar-chart">
        {items.map((item) => {
          const barPx = item.value === 0 ? 4 : Math.max(Math.round((item.value / maxVal) * 105), 10);
          return (
            <div key={item.label} className="vbar-col">
              <div className="vbar-val">{item.display ?? item.value}</div>
              <div
                className="vbar-rect"
                style={{
                  height: `${barPx}px`,
                  background: item.color,
                }}
              />
              <div className="vbar-name">{item.label}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function OverviewSection({ data }) {
  const farmers = data.farmers || [];
  const purchases = data.purchases || [];
  const surveys = data.surveys || [];

  const maleCount = farmers.filter((f) => (f.gender || 'Male') === 'Male').length;
  const femaleCount = farmers.filter((f) => f.gender === 'Female').length;

  let under18 = 0;
  let age18to35 = 0;
  let age36plus = 0;
  let ageUnknown = 0;
  for (const f of farmers) {
    const age = calculateAge(f.date_of_birth);
    if (age === null) ageUnknown++;
    else if (age < 18) under18++;
    else if (age <= 35) age18to35++;
    else age36plus++;
  }

  const organicCount = farmers.filter((f) => f.farmer_type === 'Organic').length;
  const inorganicCount = farmers.filter((f) => f.farmer_type === 'Inorganic').length;
  const bothCount = farmers.filter((f) => f.farmer_type === 'Both').length;

  const cropTotals = {};
  const wardMap = {};
  for (const p of purchases) {
    const name = p.produce_name || 'Other';
    cropTotals[name] = (cropTotals[name] || 0) + Number(p.weight_kg || 0);

    const wName = p.ward || 'Unassigned Ward';
    if (!wardMap[wName]) wardMap[wName] = { ward: wName, city: p.resolved_city || p.city || '-', kg: 0, usd: 0, count: 0 };
    wardMap[wName].kg += Number(p.weight_kg || 0);
    wardMap[wName].usd += Number(p.total_payment || 0);
    wardMap[wName].count += 1;
  }

  const cropItems = Object.entries(cropTotals).map(([label, kg], idx) => ({
    label,
    value: Math.round(kg),
    display: `${kg.toFixed(0)}kg`,
    color: ['#245c3c', '#db2777', '#d97706', '#1d63b8'][idx % 4],
  }));

  const wardRows = Object.values(wardMap).sort((a, b) => b.kg - a.kg);
  const grandKg = wardRows.reduce((s, w) => s + w.kg, 0);
  const grandUsd = wardRows.reduce((s, w) => s + w.usd, 0);

  const pestNone = surveys.filter((s) => s.pest_pressure === 'None').length;
  const pestLow = surveys.filter((s) => s.pest_pressure === 'Low').length;
  const pestHigh = surveys.filter((s) => s.pest_pressure === 'High').length;

  return (
    <>
      <div className="charts-grid">
        <DonutChart
          title="Farmers by Gender"
          segments={[
            { label: 'Male', value: maleCount, color: '#1d63b8' },
            { label: 'Female', value: femaleCount, color: '#db2777' },
          ]}
        />

        <DonutChart
          title="Organic vs Inorganic"
          segments={[
            { label: 'Organic', value: organicCount, color: '#245c3c' },
            { label: 'Inorganic', value: inorganicCount, color: '#d97706' },
            { label: 'Both', value: bothCount, color: '#7c3aed' },
          ]}
        />

        <VerticalBarChart
          title="Farmer Age Demographics"
          items={[
            { label: 'Below 18', value: under18, color: '#ef4444' },
            { label: '18 - 35', value: age18to35, color: '#16a34a' },
            { label: '36+', value: age36plus, color: '#1d63b8' },
            { label: 'No DOB', value: ageUnknown, color: '#9ca3af' },
          ]}
        />
      </div>

      <div className="analytics-grid">
        <VerticalBarChart
          title="Produce Purchased by Crop (kg)"
          items={
            cropItems.length > 0
              ? cropItems
              : [{ label: 'No Data', value: 0, color: '#9ca3af' }]
          }
        />

        <VerticalBarChart
          title="Crop Pest Pressure (Surveys)"
          items={[
            { label: 'None', value: pestNone, color: '#16a34a' },
            { label: 'Low', value: pestLow, color: '#d97706' },
            { label: 'High', value: pestHigh, color: '#dc2626' },
          ]}
        />
      </div>

      {/* PRODUCE BY WARD (KG & TONNES) */}
      <div className="card">
        <h3>Produce Intake by Ward (kg &amp; Tonnes)</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Ward</th>
                <th>City</th>
                <th>Deliveries</th>
                <th>Total (kg)</th>
                <th>Total (Tonnes)</th>
                <th>Total Payout</th>
              </tr>
            </thead>
            <tbody>
              {wardRows.map((w) => (
                <tr key={w.ward}>
                  <td><strong>{w.ward}</strong></td>
                  <td>{w.city}</td>
                  <td>{w.count}</td>
                  <td><strong>{w.kg.toFixed(1)} kg</strong></td>
                  <td><span className="badge badge-blue">{(w.kg / 1000).toFixed(3)} t</span></td>
                  <td>${w.usd.toFixed(2)}</td>
                </tr>
              ))}
              {wardRows.length > 0 && (
                <tr style={{ background: '#ecfdf5', fontWeight: 800 }}>
                  <td>GRAND TOTAL ({wardRows.length} Wards)</td>
                  <td>-</td>
                  <td>{purchases.length}</td>
                  <td>{grandKg.toFixed(1)} kg</td>
                  <td>{(grandKg / 1000).toFixed(3)} tonnes</td>
                  <td>${grandUsd.toFixed(2)}</td>
                </tr>
              )}
              {wardRows.length === 0 && (
                <tr><td colSpan="6">No ward intake data yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}