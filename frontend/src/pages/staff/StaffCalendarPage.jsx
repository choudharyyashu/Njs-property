import React from 'react';
import { PageHeader } from '../../components/PageHeader';
import { BookingCalendar } from '../../components/calendar/BookingCalendar';
import { AdminDiaryView } from '../../components/calendar/AdminDiaryView';

export const StaffCalendarPage = () => {
  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Survey Booking Calendar"
        subtitle="Schedule and synchronize on-site property inspections with chartered surveyors across the UK."
        breadcrumb={['Operations', 'Booking Calendar']}
      />
      <BookingCalendar />
      <AdminDiaryView />
    </div>
  );
};
