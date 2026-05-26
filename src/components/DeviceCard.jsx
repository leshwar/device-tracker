import {
  Laptop, Smartphone, Tablet, Camera, Tv, Gamepad2, Watch,
  Calendar, DollarSign, ShieldCheck, ShieldAlert,
} from 'lucide-react';
import { STATUS_CLASSES, CONDITION_CLASSES } from '../data/categories';
import { getBrandLogoUrl } from '../utils/brandLogos';

const categoryIcons = {
  Laptops: Laptop,
  Mobiles: Smartphone,
  Tablets: Tablet,
  Cameras: Camera,
  Televisions: Tv,
  Gaming: Gamepad2,
  Wearables: Watch,
};

const categoryGradients = {
  Laptops: 'from-blue-500 to-indigo-600',
  Mobiles: 'from-emerald-500 to-teal-600',
  Tablets: 'from-violet-500 to-purple-600',
  Cameras: 'from-rose-500 to-pink-600',
  Televisions: 'from-amber-500 to-orange-600',
  Gaming: 'from-cyan-500 to-blue-600',
  Wearables: 'from-pink-500 to-rose-600',
};

function getSupportStatus(supportEnd) {
  if (!supportEnd) return null;
  const end = new Date(supportEnd);
  const now = new Date();
  const diffMonths = (end.getFullYear() - now.getFullYear()) * 12 + (end.getMonth() - now.getMonth());

  if (diffMonths < 0) return { label: 'Expired', color: 'text-red-600 bg-red-50' };
  if (diffMonths <= 6) return { label: `${diffMonths}mo left`, color: 'text-amber-600 bg-amber-50' };
  if (diffMonths <= 12) return { label: `${diffMonths}mo left`, color: 'text-yellow-600 bg-yellow-50' };
  const years = Math.floor(diffMonths / 12);
  const months = diffMonths % 12;
  return {
    label: months > 0 ? `${years}y ${months}mo left` : `${years}y left`,
    color: 'text-green-600 bg-green-50',
  };
}

export default function DeviceCard({ device, onClick }) {
  const Icon = categoryIcons[device.category] || Laptop;
  const gradient = categoryGradients[device.category] || 'from-gray-500 to-gray-600';
  const osSupport = getSupportStatus(device.software_support_end);
  const secSupport = getSupportStatus(device.security_support_end);
  const hasDual = device.software_support_end && device.security_support_end && device.software_support_end !== device.security_support_end;
  const primarySupport = secSupport || osSupport;
  const statusClass = STATUS_CLASSES[device.status] || '';
  const conditionClass = CONDITION_CLASSES[device.condition] || '';

  // Get top 2 specs to show
  const specEntries = Object.entries(device.specs || {}).slice(0, 2);

  return (
    <div
      onClick={onClick}
      className="device-card bg-white dark:bg-[#1a1d2e] rounded-xl p-3 @2xl/main:p-4 shadow-sm border border-gray-100 dark:border-gray-700/50
                 cursor-pointer"
    >
      {/* Header with brand logo and status */}
      <div className="flex items-start justify-between mb-1.5 @2xl/main:mb-2">
        {(() => {
          const logoUrl = getBrandLogoUrl(device.brand);
          if (logoUrl) {
            return (
              <div className="w-7 h-7 @2xl/main:w-9 @2xl/main:h-9 rounded-lg bg-white dark:bg-gray-200 flex items-center justify-center shadow-sm p-1 @2xl/main:p-1.5">
                <img src={logoUrl} alt={device.brand} className="w-full h-full object-contain" />
              </div>
            );
          }
          return (
            <div className={`w-7 h-7 @2xl/main:w-9 @2xl/main:h-9 rounded-lg bg-gradient-to-br ${gradient} flex items-center justify-center shadow-sm`}>
              <Icon size={16} className="text-white" />
            </div>
          );
        })()}
        <span className={`text-[10px] font-semibold px-1.5 @2xl/main:px-2 py-0.5 rounded-full ${statusClass}`}>
          {device.status}
        </span>
      </div>

      {/* Device name and brand */}
      <h3 className="font-bold text-gray-900 dark:text-white text-[13px] @2xl/main:text-sm leading-tight mb-0.5 line-clamp-1">
        {device.name}
      </h3>
      <p className="text-[10px] @2xl/main:text-xs text-gray-500 dark:text-gray-400 mb-1.5 @2xl/main:mb-2">
        {device.brand} · {device.category}{device.owner ? ` · ${device.owner}` : ''}
      </p>

      {/* Quick specs - hidden in compact mode */}
      {specEntries.length > 0 && (
        <div className="hidden @2xl/main:block space-y-0.5 mb-2">
          {specEntries.map(([key, val]) => (
            <div key={key} className="flex items-center gap-1.5">
              <span className="text-[10px] text-gray-400 dark:text-gray-500 uppercase font-medium w-14 shrink-0 truncate">{key}</span>
              <span className="text-[10px] text-gray-600 dark:text-gray-300 truncate">{val}</span>
            </div>
          ))}
        </div>
      )}

      {/* Footer info */}
      <div className="flex flex-col gap-1.5 pt-1.5 @2xl/main:pt-2 border-t border-gray-100 dark:border-gray-700/50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 @2xl/main:gap-2">
            {device.purchase_price && (
              <span className="flex items-center gap-0.5 text-[11px] text-gray-600 dark:text-gray-300">
                <DollarSign size={10} />
                {device.purchase_price.toLocaleString()}
              </span>
            )}
            <span className={`text-[10px] @2xl/main:text-[11px] font-medium ${conditionClass}`}>
              {device.condition}
            </span>
          </div>

          {!hasDual && primarySupport && (
            <span className={`text-[9px] @2xl/main:text-[10px] font-semibold px-1.5 py-0.5 rounded-full flex items-center gap-0.5 ${primarySupport.color}`}>
              <ShieldCheck size={9} />
              {primarySupport.label}
            </span>
          )}
        </div>

        {hasDual && (
          <div className="flex items-center gap-1">
            <span className={`text-[8px] @2xl/main:text-[9px] font-semibold px-1 py-0.5 rounded-full flex items-center gap-0.5 ${osSupport?.color || ''}`} title="OS/Software updates">
              <ShieldCheck size={8} className="shrink-0" />
              OS {osSupport?.label}
            </span>
            <span className={`text-[8px] @2xl/main:text-[9px] font-semibold px-1 py-0.5 rounded-full flex items-center gap-0.5 ${secSupport?.color || ''}`} title="Security updates">
              <ShieldAlert size={8} className="shrink-0" />
              Sec {secSupport?.label}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
