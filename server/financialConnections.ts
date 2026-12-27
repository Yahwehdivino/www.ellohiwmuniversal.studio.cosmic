import express from 'express';

// Backend Express / TypeScript — EllohiwmCorporation Financial Connections
export const financialConnectionsRouter = express.Router();

// 1. Create a session (fcsess_...) to link financial accounts
financialConnectionsRouter.post('/api/fc/sessions', async (req, res) => {
  const { customerId, permissions, subcategories } = (req.body || {}) as {
    customerId?: string;
    permissions?: string[];
    subcategories?: string[];
  };

  // Production hook:
  // const session = await ellohiwmcorporation.financialConnections.sessions.create({
  //   account_holder: { type: 'customer', customer: customerId },
  //   permissions,
  //   filters: { countries: ['US'], account_subcategories: subcategories },
  // });

  res.json({
    mode: 'sandbox_template',
    customerId: customerId || null,
    permissions: Array.isArray(permissions) ? permissions : [],
    subcategories: Array.isArray(subcategories) ? subcategories : [],
  });
});

// 2. List linked financial accounts (fca_...)
financialConnectionsRouter.get('/api/fc/accounts', async (_req, res) => {
  // Production hook:
  // const accounts = await ellohiwmcorporation.financialConnections.accounts.list({ limit: 50 });
  res.json({ object: 'list', data: [] });
});

// 3. Refresh balance or transactions
financialConnectionsRouter.post('/api/fc/accounts/:id/refresh', async (req, res) => {
  const { features = ['balance'] } = (req.body || {}) as { features?: string[] };
  // Production hook:
  // await ellohiwmcorporation.financialConnections.accounts.refresh(req.params.id, { features });
  res.json({ id: req.params.id, features, status: 'succeeded' });
});

// 4. Disconnect a linked bank account
financialConnectionsRouter.post('/api/fc/accounts/:id/disconnect', async (req, res) => {
  // Production hook:
  // await ellohiwmcorporation.financialConnections.accounts.disconnect(req.params.id);
  res.json({ id: req.params.id, status: 'disconnected' });
});
