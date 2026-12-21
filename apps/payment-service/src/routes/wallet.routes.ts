import { Router } from 'express';
import type { Money } from '@youmart/shared-types';
import {
  AdPaymentBody,
  CreateTopupBody,
  ReferralEntryBody,
  WalletTransactionsQuery,
} from '../wallet/wallet.schema';
import {
  adPayment,
  createTopup,
  forfeitWallet,
  getTopup,
  getWalletSummary,
  listTransactions,
  referralEntry,
  releaseHold,
} from '../wallet/wallet.service';
import { requireAuth, requireServiceAuth } from '../authMiddleware';
import { z } from 'zod';
import { adPaymentStatus, createAdCheckout } from '../payment/ad-payment.service';
import { requireUserId } from '../authToken';

// W9: YouMart Wallet. Every customer route acts on the token's own wallet only.
export const walletRouter: Router = Router();

// --- SERVICE-ONLY (never reachable through the gateway, which blocks /internal) ---------------

// auth-service: the balance shown before an account is deleted.
walletRouter.get('/internal/users/:userId', requireServiceAuth, async (req, res) => {
  const userId = typeof req.params.userId === 'string' ? req.params.userId : '';
  res.status(200).json(await getWalletSummary(userId));
});

// auth-service: the customer confirmed giving up their balance when deleting the account.
walletRouter.post('/internal/users/:userId/forfeit', requireServiceAuth, async (req, res) => {
  const userId = typeof req.params.userId === 'string' ? req.params.userId : '';
  res.status(200).json(await forfeitWallet(userId));
});

// order-service: an unpaid order was cancelled / expired - its reserved wallet money goes back.
walletRouter.post('/internal/holds/:orderId/release', requireServiceAuth, async (req, res) => {
  const orderId = typeof req.params.orderId === 'string' ? req.params.orderId : '';
  await releaseHold(orderId);
  res.status(200).json({ released: true });
});

// v1.17 order-service: a Refer & Earn reward paid in (CREDIT) or taken back after a return (DEBIT).
walletRouter.post('/internal/users/:userId/referral', requireServiceAuth, async (req, res) => {
  const userId = typeof req.params.userId === 'string' ? req.params.userId : '';
  res.status(200).json(await referralEntry(userId, ReferralEntryBody.parse(req.body)));
});

// v1.19 seller-service: an advertiser pays for an approved ad.
walletRouter.post('/internal/users/:userId/ad-payment', requireServiceAuth, async (req, res) => {
  const userId = typeof req.params.userId === 'string' ? req.params.userId : '';
  res.status(200).json(await adPayment(userId, AdPaymentBody.parse(req.body)));
});

// seller-service: an advertiser pays for an approved ad by card / UPI (not from the wallet).
const AdCheckoutBody = z.object({
  adId: z.string().uuid(),
  amount: z.string().regex(/^\d{1,9}\.\d{2}$/),
  reference: z.string().min(1).max(30),
});
walletRouter.post('/internal/users/:userId/ad-checkout', requireServiceAuth, async (req, res) => {
  const userId = typeof req.params.userId === 'string' ? req.params.userId : '';
  const body = AdCheckoutBody.parse(req.body);
  res.status(200).json(
    await createAdCheckout(userId, {
      adId: body.adId,
      amount: body.amount as Money,
      reference: body.reference,
    }),
  );
});

// seller-service: has this ad been paid by card / UPI?
walletRouter.get('/internal/ads/:adId/payment', requireServiceAuth, async (req, res) => {
  const adId = typeof req.params.adId === 'string' ? req.params.adId : '';
  res.status(200).json(await adPaymentStatus(adId));
});

// --- Customer -----------------------------------------------------------------------------------

walletRouter.get('/', requireAuth, async (req, res) => {
  res.status(200).json(await getWalletSummary(requireUserId(req)));
});

walletRouter.get('/transactions', requireAuth, async (req, res) => {
  const query = WalletTransactionsQuery.parse(req.query);
  res.status(200).json(await listTransactions(requireUserId(req), query));
});

walletRouter.post('/topups', requireAuth, async (req, res) => {
  const body = CreateTopupBody.parse(req.body);
  res.status(201).json(await createTopup(requireUserId(req), body.amount));
});

walletRouter.get('/topups/:id', requireAuth, async (req, res) => {
  const id = typeof req.params.id === 'string' ? req.params.id : '';
  res.status(200).json(await getTopup(requireUserId(req), id));
});
