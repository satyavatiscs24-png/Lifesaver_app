import { db, rpc, run } from './db';
import type { AppStatus } from '@/utils/applications';
import type { AmbulanceType } from '@/utils/trip';

/** Driver / hospital-staff applications. Applying never grants a role; an admin approval does (review_role_application). */

export interface Application {
  id: string;
  user_id: string;
  requested_role: 'driver' | 'hospital_staff';
  status: AppStatus;
  full_name: string;
  mobile: string;
  licence_number: string | null;
  ambulance_registration: string | null;
  ambulance_type: AmbulanceType | null;
  designation: string | null;
  department: string | null;
  hospital_id: string | null;
  review_note: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export type NewApplication =
  | { requested_role: 'driver'; full_name: string; mobile: string; licence_number: string; ambulance_registration: string; ambulance_type: AmbulanceType }
  | { requested_role: 'hospital_staff'; full_name: string; mobile: string; designation: string; department: string | null; hospital_id: string };

export async function listMyApplications(userId: string): Promise<Application[]> {
  return (await run<Application[]>(db().from('role_applications').select('*').eq('user_id', userId).order('created_at', { ascending: false }))) ?? [];
}

/** One flat row with every insertable column, so the insert has a single concrete type (not a union). Unused columns are null. */
interface ApplicationInsert {
  requested_role: 'driver' | 'hospital_staff';
  full_name: string;
  mobile: string;
  licence_number: string | null;
  ambulance_registration: string | null;
  ambulance_type: AmbulanceType | null;
  designation: string | null;
  department: string | null;
  hospital_id: string | null;
}

function toInsertRow(a: NewApplication): ApplicationInsert {
  if (a.requested_role === 'driver') {
    return {
      requested_role: 'driver', full_name: a.full_name, mobile: a.mobile,
      licence_number: a.licence_number, ambulance_registration: a.ambulance_registration, ambulance_type: a.ambulance_type,
      designation: null, department: null, hospital_id: null,
    };
  }
  return {
    requested_role: 'hospital_staff', full_name: a.full_name, mobile: a.mobile,
    licence_number: null, ambulance_registration: null, ambulance_type: null,
    designation: a.designation, department: a.department, hospital_id: a.hospital_id,
  };
}

export async function submitApplication(a: NewApplication): Promise<Application> {
  const row = await run<Application>(db().from('role_applications').insert(toInsertRow(a)).select('*').single());
  return row as Application;
}

/** Admin only (RLS shows every application to admins; everyone else sees only their own). */
export async function listPendingApplications(): Promise<Application[]> {
  return (await run<Application[]>(db().from('role_applications').select('*').eq('status', 'pending').order('created_at'))) ?? [];
}

export const reviewApplication = (id: string, approve: boolean, note?: string) =>
  rpc<Application>('review_role_application', { p_id: id, p_approve: approve, p_note: note ?? null });
