import { useCallback, useEffect, useState } from 'react';
import {
  getSelectedCompany,
  getCompanyDisplayName,
  withCompany,
} from '../utils/companyUtils';

/** Re-read selected company when storage changes (multi-company CRM login) */
export default function useSelectedCompany() {
  const [company, setCompany] = useState(getSelectedCompany);

  useEffect(() => {
    const sync = () => setCompany(getSelectedCompany());
    window.addEventListener('storage', sync);
    window.addEventListener('company-changed', sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('company-changed', sync);
    };
  }, []);

  const mergeParams = useCallback((params = {}) => withCompany(params), [company]);

  return {
    company,
    companyName: getCompanyDisplayName(company),
    withCompany: mergeParams,
  };
}
