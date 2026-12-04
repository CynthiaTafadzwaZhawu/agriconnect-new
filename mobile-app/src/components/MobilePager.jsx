export default function MobilePager({ page, total, pageSize = 10, onChange }) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return null;

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 14,
        padding: '10px 12px',
        background: 'white',
        borderRadius: 10,
        border: '1px solid #e5e7eb',
        fontSize: 13,
      }}
    >
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        style={{
          padding: '6px 12px',
          borderRadius: 8,
          border: '1px solid #d1d5db',
          background: page <= 1 ? '#f3f4f6' : 'white',
          color: page <= 1 ? '#9ca3af' : '#111827',
          fontWeight: 700,
          cursor: page <= 1 ? 'default' : 'pointer',
        }}
      >
        ← Prev
      </button>

      <span style={{ fontWeight: 700, color: '#374151' }}>
        Page {page} of {totalPages}
      </span>

      <button
        type="button"
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
        style={{
          padding: '6px 12px',
          borderRadius: 8,
          border: '1px solid #d1d5db',
          background: page >= totalPages ? '#f3f4f6' : 'white',
          color: page >= totalPages ? '#9ca3af' : '#111827',
          fontWeight: 700,
          cursor: page >= totalPages ? 'default' : 'pointer',
        }}
      >
        Next →
      </button>
    </div>
  );
}