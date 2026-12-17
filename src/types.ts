export type EngineMode = 'sqlite' | 'mysql';

export interface PipelineStep {
  step: string;
  detail: string;
  status: 'ok' | 'error';
}

export interface ActivityEntry {
  id: string;
  timestamp: string;
  engine: EngineMode;
  action: string;
  summary: string;
  sql: string;
  durationMs: number;
  status: 'COMMIT' | 'ROLLBACK';
}

export interface Hostel {
  hostel_id: number;
  hostel_name: string;
  hostel_type: 'BOYS' | 'GIRLS';
  location: string;
  warden_name: string;
  contact_number: string;
  total_floors: number;
  total_capacity: number;
  occupied_beds: number;
  available_beds: number;
  occupancy_percentage: number;
  room_count: number;
}

export interface RoomOccupant {
  allocation_id: number;
  student_id: number;
  full_name: string;
  department: string;
  semester: number;
  check_in_date: string;
}

export interface Room {
  room_id: number;
  hostel_id: number;
  hostel_name: string;
  hostel_type: 'BOYS' | 'GIRLS';
  room_number: string;
  floor_number: number;
  room_type: 'SINGLE' | 'DOUBLE' | 'TRIPLE' | 'FOUR_SHARING';
  total_capacity: number;
  monthly_rent: number;
  room_status: 'AVAILABLE' | 'FULL' | 'MAINTENANCE';
  occupied_beds: number;
  available_beds: number;
  occupants: RoomOccupant[];
}

export interface Student {
  student_id: number;
  full_name: string;
  email: string;
  phone: string;
  gender: 'MALE' | 'FEMALE' | 'OTHER';
  date_of_birth: string;
  department: string;
  course: string;
  semester: number;
  address: string;
  guardian_name: string;
  guardian_contact: string;
  admission_date: string;
  hostel_name: string | null;
  room_number: string | null;
  allocation_status: string;
  allocation_date: string | null;
  check_in_date: string | null;
  active_room_id: number | null;
  active_allocation_id: number | null;
  total_fees_paid: number;
  pending_fees: number;
  failed_fees: number;
  active_mess_plan: string | null;
  mess_end_date: string | null;
}

export interface MessPlan {
  plan_id: number;
  plan_name: string;
  description: string;
  monthly_price: number;
  breakfast_included: number | boolean;
  lunch_included: number | boolean;
  dinner_included: number | boolean;
  active_subscribers: number;
  active_value: number;
}

export interface MealSubscription {
  subscription_id: number;
  student_id: number;
  plan_id: number;
  start_date: string;
  end_date: string;
  subscription_status: 'ACTIVE' | 'EXPIRED' | 'CANCELLED';
  subscription_amount: number;
  full_name: string;
  department: string;
  plan_name: string;
}

export interface FeePayment {
  payment_id: number;
  student_id: number;
  fee_type: 'HOSTEL' | 'MESS' | 'SECURITY' | 'OTHER';
  amount: number;
  payment_date: string;
  payment_method: 'CASH' | 'UPI' | 'CARD' | 'BANK_TRANSFER';
  transaction_reference: string | null;
  payment_status: 'PAID' | 'PENDING' | 'FAILED';
  full_name: string;
  department: string;
  phone: string;
}

export interface Complaint {
  complaint_id: number;
  student_id: number;
  complaint_category: 'ELECTRICAL' | 'PLUMBING' | 'CLEANLINESS' | 'FOOD' | 'SECURITY' | 'FURNITURE' | 'OTHER';
  subject: string;
  description: string;
  submission_date: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  complaint_status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  resolution_notes: string | null;
  resolved_date: string | null;
  full_name: string;
  phone: string;
  hostel_name: string | null;
  room_number: string | null;
}

export interface DashboardSnapshot {
  meta: {
    engine: EngineMode;
    queryTimeMs: number;
    generatedAt: string;
  };
  kpis: {
    totalStudents: number;
    allocatedStudents: number;
    totalHostels: number;
    totalRooms: number;
    totalCapacity: number;
    occupiedBeds: number;
    availableBeds: number;
    occupancyPercent: number;
    paidRevenue: number;
    pendingFees: number;
    failedFees: number;
    activeMessCount: number;
    openComplaints: number;
  };
  hostels: Hostel[];
  rooms: Room[];
  students: Student[];
  messPlans: MessPlan[];
  mealSubscriptions: MealSubscription[];
  feePayments: FeePayment[];
  complaints: Complaint[];
  departmentBreakdown: { department: string; student_count: number }[];
  monthlyRevenue: { payment_month: string; fee_type: string; total_amount: number }[];
  pendingFeeReport: {
    student_id: number;
    full_name: string;
    phone: string;
    email: string;
    pending_payment_count: number;
    pending_amount: number;
  }[];
  admins: { admin_id: number; admin_name: string; email: string; created_at: string }[];
  activityLog: ActivityEntry[];
  tableCounts: Record<string, number>;
}

export interface SystemInfo {
  ok: boolean;
  activeEngine: EngineMode;
  mysqlConnected: boolean;
  mysqlConfig: { host: string; port: number; user: string; database: string } | null;
  lastMysqlError: string | null;
  port: number;
  lanUrls: { interface: string; ip: string; url: string }[];
  primaryMobileUrl: string;
  qrSvg: string;
}

export interface SqlPreset {
  id: string;
  category: string;
  title: string;
  description: string;
  sql: string;
  mysqlSql?: string;
}

export type TabKey =
  | 'overview'
  | 'rooms'
  | 'students'
  | 'mess'
  | 'fees'
  | 'complaints'
  | 'sql'
  | 'tour';
