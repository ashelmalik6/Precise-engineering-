import React from 'react';
import { ArrowRight, RotateCcw, ShieldAlert } from 'lucide-react';
import type { Lang } from '../types';

interface AppErrorBoundaryProps {
  lang: Lang;
  onResetHome: () => void;
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class AppErrorBoundary extends React.Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected rendering error',
    };
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isAr = this.props.lang === 'ar';
    return (
      <div className="rounded-2xl bg-white border border-rose-200 p-6 sm:p-8 shadow-md max-w-lg mx-auto my-8 text-center space-y-4">
        <span className="w-12 h-12 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </span>
        <div className="space-y-1">
          <h3 className="text-base font-black text-[#0b2242]">
            {isAr ? 'حدث خطأ غير متوقع في عرض هذه النافذة' : 'Unexpected view error occurred'}
          </h3>
          <p className="text-xs text-slate-600">
            {isAr
              ? 'يمكنك الرجوع فوراً إلى لوحة التحكم الرئيسية بأمان دون فقدان أي بيانات.'
              : 'You can safely return to the main dashboard without losing any data.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, errorMessage: '' });
              this.props.onResetHome();
            }}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#0b2242] hover:bg-[#1e4e8c] text-white px-4 py-2 text-xs font-black cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>{isAr ? 'العودة للوحة التحكم' : 'Back to Dashboard'}</span>
          </button>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, errorMessage: '' })}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0b2242] px-4 py-2 text-xs font-extrabold cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{isAr ? 'إعادة المحاولة' : 'Retry'}</span>
          </button>
        </div>
      </div>
    );
  }
}
