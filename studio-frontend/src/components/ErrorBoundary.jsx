import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('UI error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '2rem', textAlign: 'center' }}>
          <h2 style={{ marginBottom: '1rem' }}>حدث خطأ في عرض الصفحة</h2>
          <p style={{ color: 'var(--color-text-muted)', marginBottom: '1rem' }}>
            جرّب إعادة تحميل الصفحة. إن استمر الخطأ، تواصل مع الدعم.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
            إعادة التحميل
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
