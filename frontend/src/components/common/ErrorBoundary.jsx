import React from 'react';
import { AlertCircle, RefreshCw, ArrowLeft, Copy, Check } from 'lucide-react';
import { getApiBaseUrl } from '../../api/apiClient';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, componentStack: '', errorId: '', copied: false };
  }

  static getDerivedStateFromError(error) {
    const errorId = `ERR-${Date.now().toString(36).toUpperCase()}`;
    return { hasError: true, error, errorId };
  }

  componentDidCatch(error, errorInfo) {
    const componentStack = errorInfo?.componentStack || '';
    this.setState({ componentStack });
    console.error('ErrorBoundary caught an unhandled error:', error, errorInfo);

    if (!import.meta.env.DEV && typeof window !== 'undefined') {
      try {
        const storedUser = JSON.parse(localStorage.getItem('property_group_auth_user') || '{}');
        fetch(`${getApiBaseUrl()}/client-errors`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            errorId: this.state.errorId || `ERR-${Date.now().toString(36).toUpperCase()}`,
            message: String(error?.message || 'Unhandled UI Error').slice(0, 300),
            route: window.location.pathname,
            userRole: storedUser?.role || 'ANONYMOUS',
          }),
        }).catch(() => {});
      } catch {
        // never throw inside ErrorBoundary
      }
    }
  }

  componentDidUpdate(prevProps) {
    if (this.state.hasError && prevProps.locationKey !== this.props.locationKey) {
      this.setState({ hasError: false, error: null, componentStack: '', errorId: '', copied: false });
    }
  }

  handleReload = () => {
    this.setState({ hasError: false, error: null, componentStack: '', errorId: '', copied: false });
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  handleCopyDetails = () => {
    const errMsg = this.state.error?.message || 'Unknown error';
    const text = [
      `Error ID: ${this.state.errorId}`,
      `Route: ${typeof window !== 'undefined' ? window.location.pathname : ''}`,
      `Message: ${errMsg}`,
      this.state.componentStack ? `Component Stack:\n${this.state.componentStack}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        this.setState({ copied: true });
        setTimeout(() => this.setState({ copied: false }), 2000);
      }).catch(() => {});
    }
  };

  getDashboardLink = () => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname.toLowerCase();
      if (path.startsWith('/surveyor')) return '/surveyor/my-calendar';
      if (path.startsWith('/customer')) return '/customer/my-dashboard';
      if (path.startsWith('/admin') || path.startsWith('/staff')) return '/admin/dashboard';
    }
    return '/';
  };

  render() {
    if (this.state.hasError) {
      const dashboardLink = this.getDashboardLink();
      const isDev = import.meta.env.DEV;
      return (
        <div className="min-h-[60vh] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white rounded-3xl p-8 border border-slate-200/90 shadow-xl text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
              <AlertCircle className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#0B1F4D]">Notice: Section Display Refresh</h3>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                An unexpected interface issue occurred. Your data and session are secure.
              </p>
              {this.state.errorId && (
                <p className="text-[11px] font-mono text-slate-500 mt-1">
                  Reference ID: <span className="font-bold text-slate-700">{this.state.errorId}</span>
                </p>
              )}
            </div>

            {isDev && this.state.error && (
              <div className="text-left bg-red-50 border border-red-200 rounded-xl p-3 text-[11px] font-mono text-red-900 overflow-auto max-h-48">
                <div className="font-bold">{this.state.error.message || String(this.state.error)}</div>
                {this.state.componentStack && (
                  <pre className="mt-1.5 whitespace-pre-wrap text-[10px] text-red-800">{this.state.componentStack}</pre>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B1F4D] text-white text-xs font-bold hover:bg-[#162E6E] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reload Page</span>
              </button>
              <button
                type="button"
                onClick={this.handleCopyDetails}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 cursor-pointer"
              >
                {this.state.copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{this.state.copied ? 'Copied' : 'Copy error details'}</span>
              </button>
              <a
                href={dashboardLink}
                onClick={() => this.setState({ hasError: false, error: null, componentStack: '' })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Dashboard</span>
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
