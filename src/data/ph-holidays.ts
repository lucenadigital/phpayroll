export interface PhHolidayPreset {
  holidayDate: string;
  name: string;
  holidayType: 'REGULAR' | 'SPECIAL_NON_WORKING' | 'SPECIAL_WORKING';
}

export const PH_HOLIDAYS_2026_2027: PhHolidayPreset[] = [
  // --- 2026 PHILIPPINE HOLIDAYS ---
  { holidayDate: '2026-01-01', name: "New Year's Day", holidayType: 'REGULAR' },
  { holidayDate: '2026-02-17', name: 'Chinese New Year', holidayType: 'SPECIAL_NON_WORKING' },
  { holidayDate: '2026-03-20', name: "Eid'l Fitr (Est.)", holidayType: 'REGULAR' },
  { holidayDate: '2026-04-02', name: 'Maundy Thursday', holidayType: 'REGULAR' },
  { holidayDate: '2026-04-03', name: 'Good Friday', holidayType: 'REGULAR' },
  { holidayDate: '2026-04-04', name: 'Black Saturday', holidayType: 'SPECIAL_NON_WORKING' },
  { holidayDate: '2026-04-09', name: 'Araw ng Kagitingan', holidayType: 'REGULAR' },
  { holidayDate: '2026-05-01', name: 'Labor Day', holidayType: 'REGULAR' },
  { holidayDate: '2026-05-27', name: "Eid'l Adha (Est.)", holidayType: 'REGULAR' },
  { holidayDate: '2026-06-12', name: 'Independence Day', holidayType: 'REGULAR' },
  { holidayDate: '2026-08-21', name: 'Ninoy Aquino Day', holidayType: 'SPECIAL_NON_WORKING' },
  { holidayDate: '2026-08-31', name: 'National Heroes Day', holidayType: 'REGULAR' },
  { holidayDate: '2026-11-01', name: "All Saints' Day", holidayType: 'SPECIAL_NON_WORKING' },
  { holidayDate: '2026-11-02', name: "All Souls' Day", holidayType: 'SPECIAL_NON_WORKING' },
  { holidayDate: '2026-11-30', name: 'Bonifacio Day', holidayType: 'REGULAR' },
  { holidayDate: '2026-12-08', name: 'Feast of the Immaculate Conception', holidayType: 'SPECIAL_NON_WORKING' },
  { holidayDate: '2026-12-24', name: 'Christmas Eve', holidayType: 'SPECIAL_NON_WORKING' },
  { holidayDate: '2026-12-25', name: 'Christmas Day', holidayType: 'REGULAR' },
  { holidayDate: '2026-12-30', name: 'Rizal Day', holidayType: 'REGULAR' },
  { holidayDate: '2026-12-31', name: 'Last Day of the Year', holidayType: 'SPECIAL_NON_WORKING' },

  // --- 2027 PHILIPPINE HOLIDAYS ---
  { holidayDate: '2027-01-01', name: "New Year's Day", holidayType: 'REGULAR' },
  { holidayDate: '2027-02-06', name: 'Chinese New Year', holidayType: 'SPECIAL_NON_WORKING' },
  { holidayDate: '2027-03-10', name: "Eid'l Fitr (Est.)", holidayType: 'REGULAR' },
  { holidayDate: '2027-03-25', name: 'Maundy Thursday', holidayType: 'REGULAR' },
  { holidayDate: '2027-03-26', name: 'Good Friday', holidayType: 'REGULAR' },
  { holidayDate: '2027-03-27', name: 'Black Saturday', holidayType: 'SPECIAL_NON_WORKING' },
  { holidayDate: '2027-04-09', name: 'Araw ng Kagitingan', holidayType: 'REGULAR' },
  { holidayDate: '2027-05-01', name: 'Labor Day', holidayType: 'REGULAR' },
  { holidayDate: '2027-05-17', name: "Eid'l Adha (Est.)", holidayType: 'REGULAR' },
  { holidayDate: '2027-06-12', name: 'Independence Day', holidayType: 'REGULAR' },
  { holidayDate: '2027-08-21', name: 'Ninoy Aquino Day', holidayType: 'SPECIAL_NON_WORKING' },
  { holidayDate: '2027-08-30', name: 'National Heroes Day', holidayType: 'REGULAR' },
  { holidayDate: '2027-11-01', name: "All Saints' Day", holidayType: 'SPECIAL_NON_WORKING' },
  { holidayDate: '2027-11-02', name: "All Souls' Day", holidayType: 'SPECIAL_NON_WORKING' },
  { holidayDate: '2027-11-30', name: 'Bonifacio Day', holidayType: 'REGULAR' },
  { holidayDate: '2027-12-08', name: 'Feast of the Immaculate Conception', holidayType: 'SPECIAL_NON_WORKING' },
  { holidayDate: '2027-12-24', name: 'Christmas Eve', holidayType: 'SPECIAL_NON_WORKING' },
  { holidayDate: '2027-12-25', name: 'Christmas Day', holidayType: 'REGULAR' },
  { holidayDate: '2027-12-30', name: 'Rizal Day', holidayType: 'REGULAR' },
  { holidayDate: '2027-12-31', name: 'Last Day of the Year', holidayType: 'SPECIAL_NON_WORKING' },
];
