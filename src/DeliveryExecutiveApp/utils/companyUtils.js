/** Multi-company helpers — same pattern as SalesExecutiveApp / DealerApp */

export const COMPANY_IDS = ['jain-impex', 'ridhi', 'shree-jain-impex'];

export const COMPANY_NAMES = {
  'jain-impex': 'Jain Impex',
  ridhi: 'Ridhi Build Mart',
  'shree-jain-impex': 'Shree Jain Impex',
};

export const COMPANY_BADGE_STYLES = {
  'jain-impex': 'bg-blue-100 text-blue-800 border-blue-200',
  ridhi: 'bg-orange-100 text-orange-800 border-orange-200',
  'shree-jain-impex': 'bg-teal-100 text-teal-800 border-teal-200',
};

export function getSelectedCompany() {
  return localStorage.getItem('selectedCompany') || 'jain-impex';
}

export function getCompanyDisplayName(company = getSelectedCompany()) {
  return COMPANY_NAMES[company] || company;
}

/** Merge company into query/body params for /de API calls */
export function withCompany(params = {}) {
  return { company: getSelectedCompany(), ...params };
}
