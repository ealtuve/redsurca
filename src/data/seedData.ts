import { DailyCashRecord, Movement, ONTUnit, Product, Supplier } from '../types/inventory';

export const INITIAL_SUPPLIERS: Supplier[] = [];

export const INITIAL_PRODUCTS: Product[] = [];

export const INITIAL_ONT_UNITS: ONTUnit[] = [];

export const INITIAL_MOVEMENTS: Movement[] = [];

export const INITIAL_DAILY_CASH: DailyCashRecord[] = [];

export const INITIAL_OPERATORS = [
  {
    id: 'USR-001',
    username: 'admin',
    name: 'Administrador Principal',
    role: 'admin' as const,
    passwordHash: 'admin123',
    createdAt: '2026-01-01T08:00:00Z',
  },
  {
    id: 'USR-002',
    username: 'caja',
    name: 'Operador de Caja',
    role: 'cajero' as const,
    passwordHash: 'caja123',
    createdAt: '2026-01-01T08:00:00Z',
  },
  {
    id: 'USR-003',
    username: 'tecnico',
    name: 'Técnico de Campo',
    role: 'tecnico' as const,
    passwordHash: 'tecnico123',
    createdAt: '2026-01-01T08:00:00Z',
  },
];
