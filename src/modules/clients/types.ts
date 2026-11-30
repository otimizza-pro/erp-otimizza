export type ClientType = "PF" | "PJ";
export type ClientStatus = "ACTIVE" | "ARCHIVED";
export type BusinessSector = "COMERCIO" | "SERVICOS" | "SAUDE";

export const BUSINESS_SECTOR_LABELS: Record<BusinessSector, string> = {
  COMERCIO: "Comércio",
  SERVICOS: "Serviços",
  SAUDE: "Saúde",
};

export const BUSINESS_SECTOR_OPTIONS: Array<{
  value: BusinessSector;
  label: string;
  description: string;
}> = [
  {
    value: "COMERCIO",
    label: "Comércio",
    description: "Lojas físicas/online, varejo, atacado, produtos, vitrine e giro de estoque.",
  },
  {
    value: "SERVICOS",
    label: "Serviços",
    description: "Prestação de serviços, sob medida, consultorias, projetos, obras e B2B/B2C.",
  },
  {
    value: "SAUDE",
    label: "Saúde",
    description: "Clínicas, consultórios, médicos, dentistas, psicólogos, estética clínica e bem-estar.",
  },
];

export interface ClientContact {
  id?: string;
  clientId?: string;
  name: string;
  role?: string | null;
  email?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  isPrimary: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Client {
  id: string;
  type: ClientType;
  businessSector?: BusinessSector | null;
  name: string;
  tradeName?: string | null;
  document?: string | null; // Normalizado sem pontuação (11 dígitos para CPF, 14 para CNPJ)
  email?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  postalCode?: string | null;
  street?: string | null;
  number?: string | null;
  complement?: string | null;
  neighborhood?: string | null;
  city?: string | null;
  state?: string | null;
  status: ClientStatus;
  notes?: string | null;
  activeContractsCount?: number;
  createdAt: string;
  updatedAt: string;
  archivedAt?: string | null;
  contacts?: ClientContact[];
}

export interface CreateClientDTO {
  type: ClientType;
  businessSector?: BusinessSector | null;
  name: string;
  tradeName?: string | null;
  document?: string | null;
  email?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  postalCode?: string | null;
  street?: string | null;
  number?: string | null;
  complement?: string | null;
  neighborhood?: string | null;
  city?: string | null;
  state?: string | null;
  notes?: string | null;
  contacts?: Omit<ClientContact, "id" | "clientId">[];
}

export interface UpdateClientDTO extends Partial<CreateClientDTO> {
  status?: ClientStatus;
}
