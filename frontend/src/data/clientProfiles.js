// Client Profiles Mock Store with Call Communication Notes & Dedicated Complaints Log
// Matches exact NJS Property Group specifications

import { useState } from 'react';

export const INITIAL_CLIENT_PROFILES = {};

// React hook for in-memory client profiles fallback (DB persistence lives in ClientProfileModal via adminCrmAndLeadsApi)
export function useClientProfiles() {
  const [profiles, setProfiles] = useState(INITIAL_CLIENT_PROFILES);

  // Add call log
  const addCallLog = (clientEmail, callData) => {
    setProfiles((prev) => {
      const existing = prev[clientEmail] || {
        id: `CLT-${Date.now().toString().slice(-4)}`,
        name: callData.clientName || 'Client',
        email: clientEmail,
        phone: callData.clientPhone || '',
        address: callData.clientAddress || '',
        clientType: 'Private Client',
        status: 'Active Client',
        totalSpent: '£0.00',
        activeJobs: [],
        calls: [],
        complaints: [],
      };

      const newCall = {
        id: `CALL-${Date.now().toString().slice(-4)}`,
        timestamp: callData.timestamp || new Date().toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
        direction: callData.direction || 'Inbound',
        staff: callData.staff || 'NJS Operations Desk',
        duration: callData.duration || '5 mins',
        subject: callData.subject || 'Telephone Inquiry',
        notes: callData.notes || '',
        tags: callData.tags || ['Call Log'],
      };

      return {
        ...prev,
        [clientEmail]: {
          ...existing,
          calls: [newCall, ...(existing.calls || [])],
        },
      };
    });
  };

  // Add complaint
  const addComplaint = (clientEmail, complaintData) => {
    setProfiles((prev) => {
      const existing = prev[clientEmail] || {
        id: `CLT-${Date.now().toString().slice(-4)}`,
        name: complaintData.clientName || 'Client',
        email: clientEmail,
        phone: complaintData.clientPhone || '',
        address: complaintData.clientAddress || '',
        clientType: 'Private Client',
        status: 'Active Client',
        totalSpent: '£0.00',
        activeJobs: [],
        calls: [],
        complaints: [],
      };

      const newComplaint = {
        id: `CMP-${Date.now().toString().slice(-4)}`,
        loggedAt: complaintData.loggedAt || new Date().toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
        category: complaintData.category || 'General Service',
        severity: complaintData.severity || 'Medium',
        status: complaintData.status || 'Open',
        subject: complaintData.subject || 'Client Complaint',
        description: complaintData.description || '',
        assignedTo: complaintData.assignedTo || 'NJS Operations Desk',
        resolvedAt: null,
        resolutionNotes: null,
      };

      return {
        ...prev,
        [clientEmail]: {
          ...existing,
          complaints: [newComplaint, ...(existing.complaints || [])],
        },
      };
    });
  };

  // Update complaint status / resolution
  const updateComplaint = (clientEmail, complaintId, updateData) => {
    setProfiles((prev) => {
      const existing = prev[clientEmail];
      if (!existing || !existing.complaints) return prev;

      const updatedComplaints = existing.complaints.map((c) => {
        if (c.id === complaintId) {
          return {
            ...c,
            ...updateData,
            resolvedAt: updateData.status === 'Resolved' && !c.resolvedAt ? new Date().toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : c.resolvedAt,
          };
        }
        return c;
      });

      return {
        ...prev,
        [clientEmail]: {
          ...existing,
          complaints: updatedComplaints,
        },
      };
    });
  };

  return {
    profiles,
    addCallLog,
    addComplaint,
    updateComplaint,
  };
}

