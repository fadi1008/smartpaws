import axios from "axios";
import { API_BASE_URL, tokenService } from "./api";

// Types
export interface Facture {
  id: string;
  organization_id: string;
  invoice_number: string;
  amount: number;
  tva_rate: number;
  total_amount?: number;
  description: string;
  status: string;
  due_date: string;
  paid_date?: string;
  created_at: string;
  updated_at: string;
}

export interface ContributionRequest {
  id: string;
  facture_id: string;
  contributor_id: string;
  contributor_name: string;
  contributor_phone?: string;
  contributor_email: string;
  proposed_amount: number;
  description?: string;
  status: "En attente" | "Acceptée" | "Refusée" | "Annulée";
  response_message?: string;
  created_at: string;
  updated_at: string;
  responded_at?: string;
}

export interface FactureWithContributions extends Facture {
  total_contributions: number;
  total_contributed_amount: number;
  contributions_by_status: Record<string, number>;
  contributions: ContributionRequest[];
}

export interface ContributionSummary {
  total_facture: number;
  accepted_amount: number;
  pending_amount: number;
  remaining_amount: number;
  coverage_percentage: number;
  total_contributions_count: number;
  accepted_contributions_count: number;
  pending_contributions_count: number;
}

// Facture Service
export const factureService = {
  async getAll(): Promise<any> {
    try {
      const token = await tokenService.getAccessToken();
      const response = await axios.get(`${API_BASE_URL}/api/v1/factures/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return response.data;
    } catch (error) {
      console.error("Error fetching factures:", error);
      throw error;
    }
  },

  async getById(id: string): Promise<Facture> {
    try {
      const token = await tokenService.getAccessToken();
      const response = await axios.get(`${API_BASE_URL}/api/v1/factures/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return response.data;
    } catch (error) {
      console.error(`Error fetching facture ${id}:`, error);
      throw error;
    }
  },

  async getWithContributions(id: string): Promise<FactureWithContributions> {
    try {
      const token = await tokenService.getAccessToken();
      const response = await axios.get(`${API_BASE_URL}/api/v1/contributions/facture/${id}/detail`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return response.data;
    } catch (error) {
      console.error(`Error fetching facture details ${id}:`, error);
      throw error;
    }
  },

  async getContributionSummary(id: string): Promise<ContributionSummary> {
    try {
      const token = await tokenService.getAccessToken();
      const response = await axios.get(`${API_BASE_URL}/api/v1/contributions/facture/${id}/summary`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return response.data;
    } catch (error) {
      console.error(`Error fetching contribution summary ${id}:`, error);
      throw error;
    }
  },

  async create(data: {
    organization_id: string;
    amount: number;
    tva_rate: number;
    description: string;
    invoice_number: string;
    due_date: string;
  }): Promise<Facture> {
    try {
      const token = await tokenService.getAccessToken();
      const response = await axios.post(`${API_BASE_URL}/api/v1/factures/`, data, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return response.data;
    } catch (error) {
      console.error("Error creating facture:", error);
      throw error;
    }
  },

  async update(
    id: string,
    data: Partial<{
      amount: number;
      tva_rate: number;
      description: string;
      status: string;
      due_date: string;
    }>
  ): Promise<Facture> {
    try {
      const token = await tokenService.getAccessToken();
      const response = await axios.put(`${API_BASE_URL}/api/v1/factures/${id}`, data, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return response.data;
    } catch (error) {
      console.error(`Error updating facture ${id}:`, error);
      throw error;
    }
  },

  async delete(id: string): Promise<void> {
    try {
      const token = await tokenService.getAccessToken();
      await axios.delete(`${API_BASE_URL}/api/v1/factures/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch (error) {
      console.error(`Error deleting facture ${id}:`, error);
      throw error;
    }
  },

  async markAsPaid(id: string): Promise<Facture> {
    try {
      const token = await tokenService.getAccessToken();
      const response = await axios.post(
        `${API_BASE_URL}/api/v1/factures/${id}/mark-paid`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    } catch (error) {
      console.error(`Error marking facture as paid ${id}:`, error);
      throw error;
    }
  },
};

// Contribution Service
export const contributionService = {
  async create(data: {
    facture_id: string;
    proposed_amount: number;
    description?: string;
  }): Promise<ContributionRequest> {
    try {
      const token = await tokenService.getAccessToken();
      const response = await axios.post(`${API_BASE_URL}/api/v1/contributions/`, data, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return response.data;
    } catch (error) {
      console.error("Error creating contribution:", error);
      throw error;
    }
  },

  async getById(id: string): Promise<ContributionRequest> {
    try {
      const token = await tokenService.getAccessToken();
      const response = await axios.get(`${API_BASE_URL}/api/v1/contributions/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return response.data;
    } catch (error) {
      console.error(`Error fetching contribution ${id}:`, error);
      throw error;
    }
  },

  async getByFacture(factureId: string): Promise<ContributionRequest[]> {
    try {
      const token = await tokenService.getAccessToken();
      const response = await axios.get(`${API_BASE_URL}/api/v1/contributions/facture/${factureId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return response.data;
    } catch (error) {
      console.error(`Error fetching contributions for facture ${factureId}:`, error);
      throw error;
    }
  },

  async getByContributor(contributorId: string): Promise<ContributionRequest[]> {
    try {
      const token = await tokenService.getAccessToken();
      const response = await axios.get(
        `${API_BASE_URL}/api/v1/contributions/contributor/${contributorId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    } catch (error) {
      console.error(`Error fetching contributions by contributor:`, error);
      throw error;
    }
  },

  async getOrganizationContributions(): Promise<ContributionRequest[]> {
    try {
      const token = await tokenService.getAccessToken();
      const response = await axios.get(
        `${API_BASE_URL}/api/v1/contributions/organization/received`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    } catch (error) {
      console.error("Error fetching organization contributions:", error);
      throw error;
    }
  },

  async respond(
    id: string,
    data: {
      status: "Acceptée" | "Refusée";
      response_message?: string;
    }
  ): Promise<ContributionRequest> {
    try {
      const token = await tokenService.getAccessToken();
      const response = await axios.post(
        `${API_BASE_URL}/api/v1/contributions/${id}/respond`,
        data,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    } catch (error) {
      console.error(`Error responding to contribution ${id}:`, error);
      throw error;
    }
  },

  async delete(id: string): Promise<void> {
    try {
      const token = await tokenService.getAccessToken();
      await axios.delete(`${API_BASE_URL}/api/v1/contributions/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch (error) {
      console.error(`Error deleting contribution ${id}:`, error);
      throw error;
    }
  },
};
