import React, { useEffect, useState } from 'react';
import { Plus, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';
import { adminSettingsApi } from '../../api/adminApi';
import { useToast } from '../ToastContext';

const EMPTY_CARD = {
  service: 'RICS Level 2 Home Survey',
  propertyType: 'all',
  bedroomsMin: 1,
  bedroomsMax: 4,
  ageBand: 'all',
  baseFee: '',
  validFrom: new Date().toISOString().slice(0, 10),
  validTo: '',
  active: true,
};

const EMPTY_RULE = {
  name: '',
  ruleType: 'POSTCODE_PREFIX',
  matchValue: '',
  surchargeType: 'FIXED',
  amount: '',
  active: true,
};

export function RateCardManager() {
  const { addToast } = useToast();
  const [rateCards, setRateCards] = useState([]);
  const [pricingRules, setPricingRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newCard, setNewCard] = useState(EMPTY_CARD);
  const [newRule, setNewRule] = useState(EMPTY_RULE);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await adminSettingsApi.getRateCards();
      const data = res?.data?.data || res?.data || {};
      setRateCards(data.rateCards || []);
      setPricingRules(data.pricingRules || []);
    } catch {
      addToast({ type: 'error', title: 'Error', message: 'Failed to load rate cards.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateCard = async (e) => {
    e.preventDefault();
    if (!newCard.baseFee || Number(newCard.baseFee) <= 0) {
      addToast({ type: 'error', title: 'Validation', message: 'Enter a valid base fee (> 0).' });
      return;
    }
    try {
      await adminSettingsApi.createRateCard({
        ...newCard,
        bedroomsMin: Number(newCard.bedroomsMin),
        bedroomsMax: Number(newCard.bedroomsMax),
        baseFee: Number(newCard.baseFee),
        validTo: newCard.validTo || null,
      });
      setNewCard(EMPTY_CARD);
      addToast({ type: 'success', title: 'Saved', message: 'Rate card created.' });
      loadData();
    } catch (err) {
      addToast({ type: 'error', title: 'Error', message: err?.response?.data?.message || 'Failed to create rate card.' });
    }
  };

  const handleToggleCard = async (card) => {
    try {
      await adminSettingsApi.updateRateCard(card.id, { active: !card.active });
      loadData();
    } catch {
      addToast({ type: 'error', title: 'Error', message: 'Failed to update rate card.' });
    }
  };

  const handleDeleteCard = async (id) => {
    try {
      await adminSettingsApi.deleteRateCard(id);
      addToast({ type: 'success', title: 'Deleted', message: 'Rate card removed.' });
      loadData();
    } catch {
      addToast({ type: 'error', title: 'Error', message: 'Failed to delete rate card.' });
    }
  };

  const handleCreateRule = async (e) => {
    e.preventDefault();
    if (!newRule.name.trim() || newRule.amount === '') {
      addToast({ type: 'error', title: 'Validation', message: 'Rule name and amount are required.' });
      return;
    }
    try {
      await adminSettingsApi.createPricingRule({
        ...newRule,
        amount: Number(newRule.amount),
      });
      setNewRule(EMPTY_RULE);
      addToast({ type: 'success', title: 'Saved', message: 'Pricing rule created.' });
      loadData();
    } catch (err) {
      addToast({ type: 'error', title: 'Error', message: err?.response?.data?.message || 'Failed to create pricing rule.' });
    }
  };

  const handleDeleteRule = async (id) => {
    try {
      await adminSettingsApi.deletePricingRule(id);
      loadData();
    } catch {
      addToast({ type: 'error', title: 'Error', message: 'Failed to delete pricing rule.' });
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-6 mt-6 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-slate-900">Quote Rate Cards &amp; Pricing Rules</h2>
          <p className="text-sm text-slate-500">
            All instant public quotes are computed from these database rate cards. Unmatched properties trigger manual review.
          </p>
        </div>
      </div>

      <form onSubmit={handleCreateCard} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6 p-3 sm:p-4 bg-slate-50 rounded-lg border border-slate-200">
        <input
          type="text"
          placeholder="Service (e.g. RICS Level 2 Home Survey)"
          value={newCard.service}
          onChange={(e) => setNewCard((p) => ({ ...p, service: e.target.value }))}
          className="w-full min-w-0 px-3 py-2 border border-slate-300 rounded-md text-sm bg-white"
          required
        />
        <select
          value={newCard.propertyType}
          onChange={(e) => setNewCard((p) => ({ ...p, propertyType: e.target.value }))}
          className="w-full min-w-0 px-3 py-2 border border-slate-300 rounded-md text-sm bg-white"
        >
          <option value="all">All Property Types</option>
          <option value="flat">Flat / Apt</option>
          <option value="terraced">Terraced</option>
          <option value="semi-detached">Semi-Detached</option>
          <option value="detached">Detached</option>
          <option value="bungalow">Bungalow</option>
        </select>
        <div className="flex gap-2">
          <input
            type="number"
            min="0"
            placeholder="Min Beds"
            value={newCard.bedroomsMin}
            onChange={(e) => setNewCard((p) => ({ ...p, bedroomsMin: e.target.value }))}
            className="w-1/2 px-3 py-2 border border-slate-300 rounded-md text-sm"
          />
          <input
            type="number"
            min="1"
            placeholder="Max Beds"
            value={newCard.bedroomsMax}
            onChange={(e) => setNewCard((p) => ({ ...p, bedroomsMax: e.target.value }))}
            className="w-1/2 px-3 py-2 border border-slate-300 rounded-md text-sm"
          />
        </div>
        <div className="flex flex-col sm:flex-row gap-2 min-w-0">
          <input
            type="number"
            step="0.01"
            min="1"
            placeholder="Base Fee Excl. VAT (£)"
            value={newCard.baseFee}
            onChange={(e) => setNewCard((p) => ({ ...p, baseFee: e.target.value }))}
            className="w-full flex-1 min-w-0 px-3 py-2 border border-slate-300 rounded-md text-sm bg-white"
            required
          />
          <button
            type="submit"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1 px-3 py-2 bg-emerald-700 text-white rounded-md text-sm font-medium hover:bg-emerald-800 shrink-0"
          >
            <Plus size={15} /> Add
          </button>
        </div>
      </form>

      {loading ? (
        <p className="text-sm text-slate-500">Loading rate cards...</p>
      ) : rateCards.length === 0 ? (
        <div className="flex items-center gap-2 p-4 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800 mb-6">
          <AlertCircle size={16} />
          <span>No rate cards configured yet. Public instant quotes will default to Manual Review until rate cards are added.</span>
        </div>
      ) : (
        <div className="overflow-x-auto mb-6">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-600">
                <th className="py-2 pr-3">Service</th>
                <th className="py-2 pr-3">Property</th>
                <th className="py-2 pr-3">Beds</th>
                <th className="py-2 pr-3">Base Fee (£)</th>
                <th className="py-2 pr-3">Valid From</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rateCards.map((c) => (
                <tr key={c.id} className="border-b border-slate-100">
                  <td className="py-2 pr-3 font-medium text-slate-800">{c.service}</td>
                  <td className="py-2 pr-3">{c.propertyType}</td>
                  <td className="py-2 pr-3">{c.bedroomsMin}–{c.bedroomsMax}</td>
                  <td className="py-2 pr-3 font-semibold">£{Number(c.baseFee).toFixed(2)}</td>
                  <td className="py-2 pr-3 text-xs text-slate-500">{String(c.validFrom).slice(0, 10)}</td>
                  <td className="py-2 pr-3">
                    <button
                      type="button"
                      onClick={() => handleToggleCard(c)}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                        c.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      <CheckCircle2 size={12} /> {c.active ? 'Active' : 'Inactive'}
                    </button>
                  </td>
                  <td className="py-2 text-right">
                    <button
                      type="button"
                      onClick={() => handleDeleteCard(c.id)}
                      className="text-red-600 hover:text-red-800 p-1"
                      title="Delete rate card"
                    >
                      <Trash2 size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h3 className="text-md font-semibold text-slate-800 mb-2">Pricing Surcharge Rules</h3>
      <form onSubmit={handleCreateRule} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 mb-4">
        <input
          type="text"
          placeholder="Rule Name"
          value={newRule.name}
          onChange={(e) => setNewRule((p) => ({ ...p, name: e.target.value }))}
          className="w-full min-w-0 px-3 py-2 border border-slate-300 rounded-md text-sm bg-white"
          required
        />
        <select
          value={newRule.ruleType}
          onChange={(e) => setNewRule((p) => ({ ...p, ruleType: e.target.value }))}
          className="w-full min-w-0 px-3 py-2 border border-slate-300 rounded-md text-sm bg-white"
        >
          <option value="POSTCODE_PREFIX">Postcode Prefix</option>
          <option value="LISTED_BUILDING">Listed Building</option>
          <option value="AGE_OVER">Age Before Year</option>
          <option value="EXTRA">Extra Add-on</option>
        </select>
        <input
          type="text"
          placeholder="Match (e.g. SW1,W1 or 1900)"
          value={newRule.matchValue}
          onChange={(e) => setNewRule((p) => ({ ...p, matchValue: e.target.value }))}
          className="w-full min-w-0 px-3 py-2 border border-slate-300 rounded-md text-sm bg-white"
        />
        <select
          value={newRule.surchargeType}
          onChange={(e) => setNewRule((p) => ({ ...p, surchargeType: e.target.value }))}
          className="w-full min-w-0 px-3 py-2 border border-slate-300 rounded-md text-sm bg-white"
        >
          <option value="FIXED">Fixed (£)</option>
          <option value="PERCENT">Percent (%)</option>
        </select>
        <div className="flex flex-col sm:flex-row gap-2 min-w-0">
          <input
            type="number"
            step="0.01"
            min="0"
            placeholder="Amount"
            value={newRule.amount}
            onChange={(e) => setNewRule((p) => ({ ...p, amount: e.target.value }))}
            className="w-full flex-1 min-w-0 px-3 py-2 border border-slate-300 rounded-md text-sm bg-white"
            required
          />
          <button
            type="submit"
            className="w-full sm:w-auto px-3 py-2 bg-slate-800 text-white rounded-md text-sm font-medium hover:bg-slate-900 shrink-0"
          >
            Add
          </button>
        </div>
      </form>

      {pricingRules.length > 0 && (
        <div className="space-y-2">
          {pricingRules.map((r) => (
            <div key={r.id} className="flex items-center justify-between px-3 py-2 bg-slate-50 rounded border border-slate-200 text-sm">
              <span>
                <strong>{r.name}</strong> ({r.ruleType}{r.matchValue ? `: ${r.matchValue}` : ''}) —{' '}
                {r.surchargeType === 'PERCENT' ? `${Number(r.amount)}%` : `£${Number(r.amount).toFixed(2)}`}
              </span>
              <button type="button" onClick={() => handleDeleteRule(r.id)} className="text-red-600 hover:text-red-800 p-1">
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
