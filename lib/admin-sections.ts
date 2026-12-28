import { SHOP_LIVE } from '@/lib/shop';

export const ADMIN_SECTIONS = [
  { group: 'Overview', items: [
    { href: '/admin', label: 'Dashboard', hint: 'Today at a glance' },
    { href: '/admin/revenue', label: 'Revenue', hint: 'Paid Pro, earnings, autopay dates, campaigns' },
    { href: '/admin/analytics', label: 'Analytics', hint: 'Visits, growth, app downloads' },
  ] },
  { group: 'People', items: [
    { href: '/admin/users', label: 'Users', hint: 'Search, give Pro, export, delete' },
    { href: '/admin/chats', label: 'Ask Anything', hint: 'Every chat, newest first' },
    { href: '/admin/guide-chats', label: 'NDA Guide Chats', hint: '₹19 guide buyers' },
    { href: '/admin/recordings', label: 'PPDT Recordings', hint: 'Results and OLQ reports' },
    { href: '/admin/lecturettes', label: 'Lecturettes', hint: 'Lecturette recordings' },
  ] },
  { group: 'Content', items: [
    { href: '/admin/ppdt', label: 'PPDT Pictures', hint: 'Add pictures and stories' },
    { href: '/admin/exams', label: 'Exam Mocks', hint: 'Import and publish timed tests' },
    { href: '/admin/chapters', label: 'Chapter-wise', hint: 'Sort questions into chapters' },
    { href: '/admin/oir', label: 'OIR Sets', hint: 'Import question sets' },
    { href: '/admin/homepage', label: 'Home Page', hint: 'Candidates and centre images' },
  ] },
  { group: 'Growth & Tools', items: [
    ...(SHOP_LIVE ? [{ href: '/admin/shop', label: 'T-shirt Shop', hint: 'Orders, Qikink connection, open or close' }] : []),
    { href: '/admin/institutes', label: 'Coaching Institutes', hint: 'White-label portals and batches' },
    { href: '/admin/creators', label: 'Creators', hint: 'Creator partnerships' },
    { href: '/admin/collabs', label: 'Collaborations', hint: 'Brands and creators who filled in the form' },
    { href: '/admin/telegram', label: 'Telegram Reports', hint: 'Sales, failures and daily totals in a channel' },
    { href: '/admin/optimize', label: 'Shrink Pictures', hint: 'Make large images smaller' },
  ] },
];
