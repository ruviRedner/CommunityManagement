export interface Guest {
  _id: string;
  fullName: string;
  phone: string;
  note: string;
  lastUsedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateGuestInput {
  fullName: string;
  phone: string;
  note: string;
}
