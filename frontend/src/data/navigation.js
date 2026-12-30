// Role-to-menu navigation configuration for NJS Property Group
// Roles: Admin (11), Admin/Staff (8), Surveyor (6), Customer (14), Partner (4)

const adminNavConfig = {
  defaultPath: '/admin/dashboard',
  label: 'Admin',
  items: [
    { id: 'dashboard', name: 'Dashboard', path: '/admin/dashboard', icon: 'LayoutDashboard', badge: null },
    { id: 'contacts', name: 'Contacts', path: '/admin/contacts', icon: 'Users', badge: null },
    { id: 'quotations-payments', name: 'Quotes', path: '/admin/quotes', icon: 'CreditCard', badge: null },
    { id: 'survey-jobs', name: 'Jobs', path: '/admin/jobs', icon: 'ClipboardCheck', badge: null },
    { id: 'booked-appointments', name: 'Booked Appointments', path: '/admin/booked-appointments', icon: 'CalendarCheck', badge: null },
    { id: 'reports-analytics', name: 'Reports', path: '/admin/reports-and-analytics', icon: 'BarChart3', badge: null },
    { id: 'messages', name: 'Support', path: '/admin/messages', icon: 'MessageSquare', badge: null },
    { id: 'settings', name: 'Settings & More', path: '/admin/settings', icon: 'Settings', badge: null },
  ],
};

export const ROLE_NAVIGATION = {
  super_admin: adminNavConfig,
  admin: adminNavConfig,
  admin_staff: {
    defaultPath: '/staff/dashboard',
    label: 'Admin / Staff',
    items: [
      { id: 'dashboard', name: 'Dashboard', path: '/staff/dashboard', icon: 'LayoutDashboard', badge: null },
      { id: 'companies', name: 'Companies', path: '/staff/companies', icon: 'Building2', badge: null },
      { id: 'crm-leads', name: 'CRM & Leads', path: '/staff/crm-and-leads', icon: 'Target', badge: null },
      { id: 'booking-calendar', name: 'Booking Calendar', path: '/staff/booking-calendar', icon: 'CalendarDays', badge: null },
      { id: 'survey-jobs', name: 'Survey Jobs', path: '/staff/survey-jobs', icon: 'ClipboardCheck', badge: null },
      { id: 'messages', name: 'Messages Inbox', path: '/admin/messages', icon: 'MessageSquare', badge: null },
      { id: 'quotations-payments', name: 'Quotations & Payments', path: '/staff/quotations-and-payments', icon: 'CreditCard', badge: null },
      { id: 'terms-documents', name: 'Terms & Documents', path: '/staff/terms-and-documents', icon: 'FileSignature', badge: null },
      { id: 'reports', name: 'Reports', path: '/staff/reports', icon: 'FileText', badge: null },
    ],
  },
  surveyor: {
    defaultPath: '/surveyor/dashboard',
    label: 'Surveyor',
    items: [
      { id: 'dashboard', name: 'Field Dashboard', path: '/surveyor/dashboard', icon: 'LayoutDashboard', badge: null },
      { id: 'my-calendar', name: 'My Diary / Calendar', path: '/surveyor/my-calendar', icon: 'Calendar', badge: null },
      { id: 'my-jobs', name: 'My Jobs', path: '/surveyor/my-jobs', icon: 'Briefcase', badge: null },
      { id: 'site-visits', name: 'Site Visits & Key Access', path: '/surveyor/site-visits', icon: 'MapPin', badge: null },
      { id: 'upload-reports', name: 'Upload Reports', path: '/surveyor/upload-reports', icon: 'UploadCloud', badge: null },
      { id: 'my-availability', name: 'My Availability', path: '/surveyor/my-availability', icon: 'Clock', badge: null },
      { id: 'messages', name: 'Messages', path: '/surveyor/messages', icon: 'MessageSquare', badge: null },
    ],
  },
  customer: {
    defaultPath: '/customer/my-dashboard',
    label: 'Customer',
    items: [
      { id: 'my-dashboard', name: 'Dashboard', path: '/customer/my-dashboard', icon: 'LayoutDashboard', badge: null },
      { id: 'quotations', name: 'My Quotations', path: '/customer/quotations', icon: 'Receipt', badge: null },
      { id: 'terms-to-sign', name: 'Terms to Sign', path: '/customer/terms-to-sign', icon: 'PenTool', badge: null },
      { id: 'invoices-payments', name: 'Invoices & Payments', path: '/customer/invoices-and-payments', icon: 'CreditCard', badge: null },
      { id: 'my-bookings', name: 'My Bookings', path: '/customer/my-bookings', icon: 'CalendarCheck', badge: null },
      { id: 'appointment-details', name: 'Appointment Details', path: '/customer/appointment-details', icon: 'CalendarDays', badge: null },
      { id: 'assigned-surveyor', name: 'Assigned Surveyor', path: '/customer/assigned-surveyor', icon: 'UserCheck', badge: null },
      { id: 'track-survey', name: 'Track My Survey', path: '/customer/track-my-survey', icon: 'Compass', badge: null },
      { id: 'reports', name: 'My Reports', path: '/customer/reports', icon: 'FileSpreadsheet', badge: null },
      { id: 'leave-review', name: 'Leave a Review', path: '/customer/leave-review', icon: 'Star', badge: null },
      { id: 'previous-surveys', name: 'Previous Surveys', path: '/customer/previous-surveys', icon: 'History', badge: null },
      { id: 'messages', name: 'Messages', path: '/customer/messages', icon: 'MessageSquare', badge: null },
      { id: 'support', name: 'Support', path: '/customer/support', icon: 'HelpCircle', badge: null },
      { id: 'my-details', name: 'My Details', path: '/customer/my-details', icon: 'User', badge: null },
    ],
  },
};
