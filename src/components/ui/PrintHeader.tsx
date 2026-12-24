import { BRAND } from '@/data/dictionaries';
import { useWeldProStore } from '@/store/useWeldProStore';

interface PrintHeaderProps {
  title: string;
  refId?: string;
}

export function PrintHeader({ title, refId }: PrintHeaderProps) {
  const settings = useWeldProStore((s) => s.settings);
  return (
    <div className="hidden print-only border-b-2 border-gunmetal-900 pb-3 mb-4">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <img
            src={BRAND.logoUrl}
            alt={BRAND.company}
            className="h-10 w-10 object-contain"
          />
          <div>
            <div className="text-lg font-extrabold text-gunmetal-900">{settings.businessName}</div>
            <div className="text-[11px] text-gunmetal-600">
              {settings.address}, {settings.city}, {settings.state} · {settings.phone}
            </div>
            <div className="text-[10px] text-gunmetal-500">Tax ID: {settings.gstDemoLabel}</div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-sm font-bold uppercase tracking-wider text-weld-600">{title}</div>
          {refId && <div className="text-xs font-mono font-semibold text-gunmetal-800">{refId}</div>}
          <div className="text-[10px] text-gunmetal-500">
            {BRAND.product} · Powered by {BRAND.company}
          </div>
        </div>
      </div>
      <div className="mt-2 text-[10px] text-gunmetal-500 italic">
        Demo document generated locally — fictional data only; not an engineering or safety certification.
      </div>
    </div>
  );
}
