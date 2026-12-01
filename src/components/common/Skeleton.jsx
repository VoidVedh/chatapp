export function ConversationListSkeleton({ count = 6 }) {
  return (
    <div style={{ padding: '8px 12px', display: 'flex', flexDirection: 'column', gap: 10 }} aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="skeleton" style={{ width: 40, height: 40, borderRadius: '50%', flexShrink: 0 }} />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div className="skeleton" style={{ width: '55%', height: 12 }} />
            <div className="skeleton" style={{ width: '80%', height: 10 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function MessageListSkeleton() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: 18 }} aria-hidden="true">
      <div className="skeleton" style={{ width: '48%', height: 44, alignSelf: 'flex-start' }} />
      <div className="skeleton" style={{ width: '42%', height: 40, alignSelf: 'flex-end' }} />
      <div className="skeleton" style={{ width: '58%', height: 56, alignSelf: 'flex-start' }} />
      <div className="skeleton" style={{ width: '36%', height: 38, alignSelf: 'flex-end' }} />
    </div>
  );
}
