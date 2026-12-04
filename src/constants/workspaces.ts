export const WORKSPACES = {
  shop_vastralaya: { id: 'shop_vastralaya', name: 'Avantika Vastralaya', color: '#1E3A8A' },
  shop_sarees: { id: 'shop_sarees', name: 'Avantika Sarees', color: '#881337' },
  gym_alpha: { id: 'gym_alpha', name: 'Alpha Fitness Unisex Gym', color: '#065F46' },
  house_main: { id: 'house_main', name: 'House', color: '#B45309' },
  workers_shared: { id: 'workers_shared', name: 'Workers', color: '#4C1D95' },
} as const;

export type WorkspaceId = keyof typeof WORKSPACES;
