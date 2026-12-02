export default function FarmerCodeField({ farmers, city, value, onChange }) {
  return (
    <div className="form-group">
      <label>{city} Farmers</label>
      {farmers.length > 0 && (
        <select
          className="form-select"
          style={{ marginBottom: 8 }}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">-- Select {city} Farmer --</option>
          {farmers.map((f) => (
            <option key={f.farmer_code} value={f.farmer_code}>
              {f.farmer_code} — {f.first_name} {f.surname} ({f.ward})
            </option>
          ))}
        </select>
      )}
      <input
        className="form-input"
        placeholder="Or enter Farmer Code"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}