import { db, rpc, run } from './db';
import { OpsError, OPS_MESSAGES } from './opsErrors';
import type { AdmissionStatus, AmbulanceType, CapacityNumbers, CapacitySource, Priority, TripStatus } from '@/utils/trip';
import type { EmergencyType } from '@/utils/emergency';

/** Hospital data access (migration 003). Patient details come only through hospital_trips(), limited to the caller's hospital. */

export interface Hospital {
  id: string;
  name: string;
  address: string;
  city: string | null;
  phone: string | null;
  is_demo: boolean;
}

export interface StaffRow {
  user_id: string;
  hospital_id: string;
  full_name: string;
  mobile: string;
  designation: string;
  department: string | null;
}

export interface Capacity extends CapacityNumbers {
  hospital_id: string;
  trauma_available: boolean;
  trauma_notes: string | null;
  data_source: CapacitySource;
  updated_at: string | null;
  updated_by: string | null;
}

export interface Incoming {
  trip_id: string;
  request_id: string;
  reference: string;
  emergency_type: EmergencyType;
  priority: Priority;
  patient_name: string;
  patient_age: number | null;
  notes: string | null;
  driver_name: string;
  ambulance_registration: string;
  ambulance_type: AmbulanceType;
  trip_status: TripStatus;
  admission_status: AdmissionStatus;
  eta_minutes: number | null;
  hospital_notified_at: string;
  hospital_ack_at: string | null;
  arrived_hospital_at: string | null;
  admitted_at: string | null;
  admission_completed_at: string | null;
  cancelled_at: string | null;
}

export async function listHospitals(): Promise<Hospital[]> {
  return (await run<Hospital[]>(db().from('hospitals').select('id,name,address,city,phone,is_demo').order('name'))) ?? [];
}

export const fetchMyStaff = (userId: string) =>
  run<StaffRow>(db().from('hospital_staff').select('*').eq('user_id', userId).maybeSingle());

export const fetchCapacity = (hospitalId: string) =>
  run<Capacity>(db().from('hospital_capacity').select('*').eq('hospital_id', hospitalId).maybeSingle());

export interface CapacityUpdate extends CapacityNumbers {
  trauma_available: boolean;
  trauma_notes: string | null;
}

export async function updateCapacity(hospitalId: string, v: CapacityUpdate): Promise<Capacity> {
  const row = await run<Capacity[]>(db().from('hospital_capacity').update(v).eq('hospital_id', hospitalId).select('*'));
  if (!row || row.length === 0) {
    throw new OpsError('forbidden', OPS_MESSAGES.forbidden);
  }
  return row[0];
}

export async function listIncoming(): Promise<Incoming[]> {
  return (await rpc<Incoming[] | null>('hospital_trips')) ?? [];
}

export const acknowledge = (tripId: string) => rpc<{ id: string }>('hospital_acknowledge', { p_trip: tripId });

export const advanceAdmission = (tripId: string, expected: AdmissionStatus, next: AdmissionStatus) =>
  rpc<{ id: string }>('hospital_advance_admission', { p_trip: tripId, p_expected: expected, p_next: next });
