import { Routes } from '@angular/router';
import { Dashboard } from './pages/dashboard/dashboard';
import { Methodology } from './pages/methodology/methodology';
import { Artifacts } from './pages/artifacts/artifacts';

export const routes: Routes = [
    {
        path: "general-summary",
        loadComponent: () => import('./pages/general-summary/general-summary').then(module => module.GeneralSummary)
    },
    {
        path: "comparator",
        loadComponent: () => import('./pages/comparator/comparator').then(module => module.Comparator)
    },
    {
        path: "artifacts",
        component: Artifacts
    },
    {
        path: "methodology",
        component: Methodology
    },
    {
        path: "",
        component: Dashboard
    }
];
