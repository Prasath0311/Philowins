import React, { useState } from 'react';
import { SellerProductForm } from '../../components/seller/SellerProductForm';
import { SellerPortalShell, type SellerRouteKey } from '../../components/seller/SellerPortalShell';

export const AddProductScreen: React.FC<{
  initialMode?: 'clothings' | 'electronics';
  onNavigateRoute?: (route: SellerRouteKey) => void;
}> = ({ initialMode, onNavigateRoute }) => {
  const [formMode, setFormMode] = useState<'clothings' | 'electronics'>(initialMode || 'clothings');

  React.useEffect(() => {
    if (initialMode) {
      setFormMode(initialMode);
    }
  }, [initialMode]);

  const form = (
    <SellerProductForm
      initialMode={formMode}
      embeddedInShell={Boolean(onNavigateRoute)}
      onModeChange={setFormMode}
    />
  );

  if (!onNavigateRoute) {
    return form;
  }

  return (
    <SellerPortalShell
      activeRoute={formMode === 'electronics' ? 'add_electronics' : 'add_clothings'}
      onNavigateRoute={onNavigateRoute}
    >
      {form}
    </SellerPortalShell>
  );
};
