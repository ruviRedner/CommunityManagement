export interface Member {
  _id: string;
  firstName: string;
  lastName: string;
  phone: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateMemberInput {
  firstName: string;
  lastName: string;
  phone: string;
  notes?: string;
}

export interface ChargeMember {
  _id: string;
  firstName: string;
  lastName: string;
  phone: string;
}
