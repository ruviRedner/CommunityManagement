export interface Member {
  _id: string;
  firstName: string;
  lastName: string;
  phone: string;
  whatsappSimulationEnabled?: true;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateMemberInput {
  firstName: string;
  lastName: string;
  phone: string;
  notes?: string | null;
}

export interface ChargeMember {
  _id: string;
  firstName: string;
  lastName: string;
  phone: string;
}
