"use client";

import { createContext, useContext, useState } from "react";

type AnalitikSummary = {
    total: number;
    selesai: number;
    dikerjakan: number;
    terlambat: number;
    progress: number;
};

type AnalitikContextType = {
    summary: AnalitikSummary;
    setSummary: (data: AnalitikSummary) => void;
};

const AnalitikContext = createContext<AnalitikContextType | null>(null);

export function AnalitikProvider({
    children,
}: {
    children: React.ReactNode;
}) {
    const [summary, setSummary] = useState<AnalitikSummary>({
        total: 0,
        selesai: 0,
        dikerjakan: 0,
        terlambat: 0,
        progress: 0,
    });

    return (
        <AnalitikContext.Provider value={{ summary, setSummary }}>
            {children}
        </AnalitikContext.Provider>
    );
}

export function useAnalitik() {
    const ctx = useContext(AnalitikContext);
    if (!ctx) {
        throw new Error("useAnalitik harus dipakai di dalam AnalitikProvider");
    }
    return ctx;
}
