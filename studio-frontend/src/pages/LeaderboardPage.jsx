import { useState, useEffect } from 'react';
import api from '../services/api';
import SkeletonLoader from '../components/SkeletonLoader';

export default function LeaderboardPage() {
  const [montirs, setMontirs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/leaderboard')
      .then(res => setMontirs(res.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <SkeletonLoader />;
  }

  const getRankClass = (i) => {
    if (i === 0) return 'gold';
    if (i === 1) return 'silver';
    if (i === 2) return 'bronze';
    return 'default';
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">لوحة المتصدرين</h2>
          <p className="page-subtitle">ترتيب المونتيرين حسب المهام المكتملة</p>
        </div>
      </div>

      <div className="card">
        {montirs.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">🏆</div>
            <div className="empty-state-text">لا يوجد مونتيرين بعد</div>
          </div>
        ) : (
          montirs.map((montir, i) => (
            <div key={montir.id} className="leaderboard-item">
              <div className={`leaderboard-rank ${getRankClass(i)}`}>
                {i + 1}
              </div>
              <div className="leaderboard-info">
                <div className="leaderboard-name">{montir.name}</div>
                <div className="leaderboard-score">
                  {montir.completed_tasks} مهمة مكتملة • {montir.pending_tasks} معلقة
                </div>
              </div>
              <div style={{ textAlign: 'left' }}>
                <div style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 800, color: 'var(--color-text)' }}>
                  {montir.completed_tasks}
                </div>
                <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>مكتملة</div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
