import React, { createContext, useState } from 'react';

export const MenuContext = createContext({
  isOpen: false,
  open: () => {},
  close: () => {},
});

export const MenuProvider = ({ children }: { children: React.ReactNode }) => {
  const [isOpen, setIsOpen] = useState(false);
  const open = () => setIsOpen(true);
  const close = () => setIsOpen(false);
  return (
    <MenuContext.Provider value={{ isOpen, open, close }}>
      {children}
    </MenuContext.Provider>
  );
};

export default MenuProvider;
