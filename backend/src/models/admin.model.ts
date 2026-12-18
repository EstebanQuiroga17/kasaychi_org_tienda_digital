export interface AdminRow {
  id: string;
  email: string;
  password_hash: string;
  full_name: string;
  is_active: boolean;
  created_at: string;
}

export interface AuthenticatedAdmin {
  id: string;
  email: string;
  fullName: string;
}

export interface AdminProfileDto {
  id: string;
  email: string;
  fullName: string;
  isActive: boolean;
  createdAt: string;
}

export interface LoginResultDto {
  token: string;
  admin: {
    id: string;
    email: string;
    fullName: string;
    createdAt: string;
  };
}
