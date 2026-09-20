export default function SkeletonLoader() {
  return (
    <div className="page-content skeleton-pulse">
      {/* Header Skeleton */}
      <div style={{ marginBottom: 'var(--space-2xl)', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div style={{ width: '100%' }}>
          <div className="skeleton skeleton-title" style={{ width: '250px', height: '36px', marginBottom: '12px' }}></div>
          <div className="skeleton skeleton-text" style={{ width: '350px', height: '14px' }}></div>
        </div>
        <div className="skeleton" style={{ width: '140px', height: '42px', borderRadius: 'var(--radius-md)' }}></div>
      </div>
      
      {/* Stats Grid Skeleton */}
      <div className="skeleton-grid">
        <div className="skeleton skeleton-card" style={{ height: '120px' }}></div>
        <div className="skeleton skeleton-card" style={{ height: '120px' }}></div>
        <div className="skeleton skeleton-card" style={{ height: '120px' }}></div>
        <div className="skeleton skeleton-card" style={{ height: '120px' }}></div>
      </div>

      {/* Main Content Area Skeleton */}
      <div className="card" style={{ padding: 'var(--space-xl)', background: 'var(--color-bg-card)', border: '1px solid var(--color-border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
          <div className="skeleton skeleton-avatar" style={{ width: '40px', height: '40px' }}></div>
          <div className="skeleton skeleton-text" style={{ width: '180px', height: '18px', marginBottom: 0 }}></div>
        </div>
        
        <div className="skeleton-container">
          {[...Array(6)].map((_, i) => (
            <div key={i} style={{ display: 'flex', gap: '16px', marginBottom: '12px' }}>
              <div className="skeleton" style={{ flex: 1, height: '48px', borderRadius: 'var(--radius-md)' }}></div>
              <div className="skeleton" style={{ width: '80px', height: '48px', borderRadius: 'var(--radius-md)' }}></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
