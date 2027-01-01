// Shapes of the Go API (see docs/http-api.md, docs/authentication.md and docs/users-api.md).

export interface Envelope<T> {
  success: boolean;
  code: number;
  data: T;
  message?: string;
}

export interface Page<T> {
  total_data: number;
  total_pages: number;
  curr_page: number;
  next_page?: number;
  prev_page?: number;
  data_per_page: number;
  data: T[];
}

export interface FieldDetail {
  field: string;
  rule: string;
}

export interface ErrorEnvelope {
  success: false;
  code: number;
  error: { code: string; message: string; details?: FieldDetail[] };
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  refresh_token: string;
}

export interface Me {
  user_id: string;
  level: string;
  tenant_id?: string;
}

export interface User {
  user_id: string;
  username: string;
  email: string;
  // WhatsApp number in the form +628..., empty when none. Absent on an older API.
  phone?: string;
  name: string;
  group_id: string | null;
  // Name of the group, sent by the API with every user (null: no group). Absent on an older API.
  group_name?: string | null;
  // Level in the group, 0-1000: in a group whose members see only their own group, a user sees the users of
  // lower or equal level. Absent on an older API.
  group_rank?: number;
  // Whether the user who asked may edit, deactivate, delete or read the history of this user (a peer or someone
  // above may not). Absent on an older API: then the buttons stay and the API decides.
  can_manage?: boolean;
  // Unit of the organisation tree (see Unit), with its code and name. Absent on an older API; null: no unit.
  // More groups of a person with two roles (group_id is the primary one). Absent on an older API.
  extra_groups?: { group_id: string; name: string }[];
  // File id of the picture (see GET /auth/users/:id/avatar). Absent on an older API; null: no picture.
  avatar_file_id?: string | null;
  // Job of the user (see Position) and its name. Absent on an older API; null: none.
  position_id?: string | null;
  position_name?: string | null;
  unit_id?: string | null;
  unit_code?: string | null;
  unit_name?: string | null;
  is_active: boolean;
  level: string;
  created_at: string;
  updated_at: string;
}

export interface Group {
  group_id: string;
  name: string;
  description: string;
  // Which users the members see in the user list: every user of the tenant, only their own group, or their own
  // unit and the units below it. Absent on an older API, which shows the whole tenant.
  user_visibility?: "tenant" | "group" | "unit";
  // Level a new member of the group starts with (0-1000). Absent on an older API.
  default_rank?: number;
  can_manage?: boolean;
}

// A unit of the organisation tree. The code is digits only and builds the tree: 123 is below 1, 12345 below 123.
export interface Unit {
  unit_id: string;
  code: string;
  name: string;
  // Whether the user who asked may edit or delete the unit (only below their own unit). Absent on an older API.
  can_manage?: boolean;
}

// A job of the organisation with its level, 0-1000 (higher is more senior). The level of a user is the level of the
// position unless it was set by hand.
export interface Position {
  position_id: string;
  name: string;
  level: number;
  description: string;
  // Only one active holder per unit (Kapolri, Kapolda, Kapolres, Kapolsek). Absent on an older API: no limit.
  max_per_unit?: number;
  // Whether the user who asked may edit or delete the position (only below their own level). Absent on an older API.
  can_manage?: boolean;
}

export interface ImportResult {
  rows: number;
  created: number;
  dry_run: boolean;
}

// GET /rbac/endpoints and GET/PUT /groups/:id/permissions
export interface Endpoint {
  endpoint_id: string;
  method: string;
  path: string;
}

export interface Permissions {
  group_id: string;
  endpoint_ids: string[];
}

// What a history row records: a move to another unit or group, a level that went up or down, or only a new position.
export type TransferKind = "transfer" | "promotion" | "demotion" | "position";

// One change of a user between units, groups or positions (GET /users/:id/transfers). Names and codes are as they
// were at the time of the change, so a rename later does not rewrite history. null: none (no unit, no group).
// The fields after created_at are absent on an older API.
export interface Transfer {
  user_transfer_id: string;
  user_id: string;
  changed_by: string | null;
  from_unit_code: string | null;
  from_unit_name: string | null;
  to_unit_code: string | null;
  to_unit_name: string | null;
  from_group_name: string | null;
  to_group_name: string | null;
  created_at: string;
  kind?: TransferKind;
  from_position_name?: string | null;
  to_position_name?: string | null;
  from_rank?: number | null;
  to_rank?: number | null;
  changed_by_name?: string | null;
}

// The own tenant (GET /tenant): what the login page and the console show of it.
export interface TenantInfo {
  code: string;
  name: string;
  has_logo: boolean;
  logo_url: string;
}
