"use client";
import React, { createContext, useContext, useState, ReactNode } from 'react';

export type Profile = {
  name?: string;
  email?: string;
  homeLocation?: string; // city name or place identifier
  officeLocation?: string;
};

const ProfileContext = createContext<{
  profile: Profile;
  setProfile: (p: Partial<Profile>) => void;
} | undefined>(undefined);

export function useProfile() {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error('useProfile must be used within ProfileProvider');
  return ctx;
}

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfileState] = useState<Profile>(() => {
    try {
      const raw = typeof window !== 'undefined' ? localStorage.getItem('profile') : null;
      if (raw) return JSON.parse(raw) as Profile;
    } catch (e) {}
    return {};
  });

  function setProfile(p: Partial<Profile>) {
    setProfileState((prev) => {
      const next = { ...prev, ...p };
      try { localStorage.setItem('profile', JSON.stringify(next)); } catch (e) {}
      return next;
    });
  }

  return (
    <ProfileContext.Provider value={{ profile, setProfile }}>
      {children}
    </ProfileContext.Provider>
  );
}
