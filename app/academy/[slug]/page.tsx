import { notFound } from 'next/navigation';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { branding } from '@/lib/institute-server';
import { AcademyEntry } from './AcademyEntry';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Student Portal', robots: { index: false } };

// Each coaching's own unique link. With ?join=CODE it is also the batch invite page.
export default async function AcademyPage({ params, searchParams }: { params: { slug: string }; searchParams: { join?: string } }) {
  const { data } = await createAdminSupabase().from('institutes').select('*').eq('slug', params.slug).maybeSingle();
  if (!data || !data.is_active) notFound();
  return <AcademyEntry brand={branding(data)} joinCode={searchParams.join || ''} />;
}
