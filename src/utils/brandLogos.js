/**
 * Brand logo URLs using Brandfetch CDN (free, high quality, clean logos).
 * Falls back to a colored-initial avatar if the brand isn't mapped.
 */

const BRAND_DOMAINS = {
  Apple: 'apple.com',
  Samsung: 'samsung.com',
  Google: 'google.com',
  Sony: 'sony.com',
  Microsoft: 'microsoft.com',
  Nintendo: 'nintendo.com',
  Valve: 'valvesoftware.com',
  Dell: 'dell.com',
  Lenovo: 'lenovo.com',
  HP: 'hp.com',
  ASUS: 'asus.com',
  Acer: 'acer.com',
  LG: 'lg.com',
  Canon: 'canon.com',
  Nikon: 'nikon.com',
  Fujifilm: 'fujifilm.com',
  Panasonic: 'panasonic.com',
  OnePlus: 'oneplus.com',
  Xiaomi: 'xiaomi.com',
  Huawei: 'huawei.com',
  Oppo: 'oppo.com',
  Nothing: 'nothing.tech',
  Motorola: 'motorola.com',
  Vivo: 'vivo.com',
  Realme: 'realme.com',
  Bose: 'bose.com',
  TCL: 'tcl.com',
  Hisense: 'hisense.com',
  Vizio: 'vizio.com',
  Garmin: 'garmin.com',
  Fitbit: 'fitbit.com',
  Tamron: 'tamron.com',
  Sigma: 'sigma-global.com',
};

/**
 * Get the brand logo URL for a given brand name.
 * Uses Brandfetch CDN which serves clean, high-quality brand logos.
 */
export function getBrandLogoUrl(brand) {
  if (!brand) return null;
  const domain = BRAND_DOMAINS[brand] || BRAND_DOMAINS[capitalize(brand)];
  if (domain) {
    return `https://cdn.brandfetch.io/${domain}/w/256/h/256`;
  }
  return null;
}

function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}
