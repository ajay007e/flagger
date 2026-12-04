import type { UserModel } from "@/generated/prisma/models";

export type User = UserModel;

export interface CreateUserInput {
  email: string;
  name: string;
  password: string;
  type: User["type"];
  isActive: boolean;
  mustChangePassword: boolean;
  updatedBy: number | null;
}

export interface UpdateUserInput {
  email?: string;
  name?: string;
  password?: string;
  type?: User["type"];
  isActive?: boolean;
  mustChangePassword?: boolean;
  sessionVersion?: number;
  updatedBy: number | null;
}

export type UserListItem = Omit<User, "password" | "sessionVersion">;

export type UserStatus = "active" | "disabled" | "deleted";

export interface UserListFilters {
  search?: string;
  type?: User["type"];
  status?: UserStatus;
  skip: number;
  take: number;
}
