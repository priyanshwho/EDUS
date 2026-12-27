import { createContext, useContext } from 'react';

export const Activity = createContext(null);
export const useActivity = () => useContext(Activity);
