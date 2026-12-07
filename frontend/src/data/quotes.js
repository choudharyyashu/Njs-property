import { useState, useEffect, useCallback } from 'react';
import { api, hasAuthToken } from '../api/apiClient';

// Initial Quotations, Invoices, and Payments (In-memory session store; DB is source of truth)
export const INITIAL_QUOTES = [];
let memoryQuotes = [];

export const getStoredQuotes = () => memoryQuotes;

export const saveStoredQuotes = (quotes) => {
  memoryQuotes = Array.isArray(quotes) ? quotes : [];
  window.dispatchEvent(new Event('propertygroup_quotes_updated'));
};

export const useQuotes = () => {
  const [quotes, setQuotesState] = useState(getStoredQuotes);

  useEffect(() => {
    const onUpdate = () => {
      setQuotesState(getStoredQuotes());
    };
    window.addEventListener('propertygroup_quotes_updated', onUpdate);
    return () => {
      window.removeEventListener('propertygroup_quotes_updated', onUpdate);
    };
  }, []);

  const setQuotes = useCallback((updater) => {
    setQuotesState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      saveStoredQuotes(next);
      return next;
    });
  }, []);

  const addQuote = useCallback((newQuote) => {
    setQuotes((prev) => [newQuote, ...prev]);
    if (hasAuthToken()) {
      api
        .post('/quotations-and-payments/quotes', {
          baseFee: newQuote.baseFee || 650.0,
          vatRate: 20.0,
        })
        .catch((err) => {
          console.warn('Failed to sync new quote to backend:', err);
        });
    }
  }, [setQuotes]);

  const updateQuote = (id, updatedFields) => {
    setQuotes((prev) =>
      prev.map((q) => {
        const matches =
          q.id === id ||
          q.refNo === id ||
          (id !== undefined && id !== null && String(q.id) === String(id)) ||
          (id !== undefined && id !== null && q.dbId && String(q.dbId) === String(id));
        if (!matches) return q;
        const currentFee = updatedFields.baseFee !== undefined ? parseFloat(updatedFields.baseFee) : (q.baseFee || 0);
        const currentDiscount = updatedFields.discount !== undefined ? parseFloat(updatedFields.discount) : (q.discount || 0);
        const extras = updatedFields.extras !== undefined ? updatedFields.extras : (q.extras || []);
        const extrasTotal = Array.isArray(extras)
          ? extras.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0)
          : 0;
        const subtotal = Math.max(0, currentFee + extrasTotal - currentDiscount);
        const vatAmount = subtotal * 0.2;
        const totalAmount = subtotal + vatAmount;

        return {
          ...q,
          ...updatedFields,
          baseFee: currentFee,
          discount: currentDiscount,
          extras,
          amountExVat: subtotal,
          vatAmount,
          totalAmount,
        };
      })
    );
  };

  const updateQuoteStatus = (id, newStatus) => {
    setQuotes((prev) =>
      prev.map((q) => {
        if (q.id !== id && q.refNo !== id) return q;
        const isPaid = newStatus === 'Paid';
        return {
          ...q,
          status: newStatus,
          paidDate: isPaid ? new Date().toLocaleDateString('en-GB') : q.paidDate,
          paymentMethod: isPaid && !q.paymentMethod ? 'BACS Bank Transfer' : q.paymentMethod,
        };
      })
    );
  };

  return { quotes, setQuotes, addQuote, updateQuote, updateQuoteStatus };
};
