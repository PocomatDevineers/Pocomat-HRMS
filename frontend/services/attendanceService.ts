import { api } from "@/lib/api";
import { isMockMode } from "@/lib/auth";
import type {
  AttendanceCorrection,
  AttendanceDay,
  AttendanceDevice,
  AttendanceStatus,
  DeviceUserMapping,
  Paginated,
  RecomputeAttendanceResponse,
  UnmappedPunchGroup,
} from "@/types/attendance";

const emptyPage = <T>(): Paginated<T> => ({
  count: 0,
  next: null,
  previous: null,
  results: [],
});

export const attendanceService = {
  async getMyAttendance(params?: {
    date_from?: string;
    date_to?: string;
    status?: AttendanceStatus;
    is_corrected?: boolean;
    is_full_day?: boolean;
    page?: number;
    page_size?: number;
  }): Promise<Paginated<AttendanceDay>> {
    if (isMockMode()) return emptyPage();
    return api<Paginated<AttendanceDay>>("/attendance/me", { params });
  },

  async getTeamAttendance(params?: {
    date_from?: string;
    date_to?: string;
    department_id?: string;
    user_id?: string;
    status?: AttendanceStatus;
    is_corrected?: boolean;
    is_full_day?: boolean;
    page?: number;
    page_size?: number;
  }): Promise<Paginated<AttendanceDay>> {
    if (isMockMode()) return emptyPage();
    return api<Paginated<AttendanceDay>>("/attendance/team", { params });
  },

  async getAttendanceDay(id: string): Promise<AttendanceDay> {
    return api<AttendanceDay>(`/attendance/days/${id}`);
  },

  async getCorrections(params?: {
    user?: string;
    date_from?: string;
    date_to?: string;
    page?: number;
    page_size?: number;
  }): Promise<Paginated<AttendanceCorrection>> {
    if (isMockMode()) return emptyPage();
    return api<Paginated<AttendanceCorrection>>("/attendance/corrections", { params });
  },

  async createCorrection(payload: {
    user_id: string;
    date: string;
    corrected_first_in?: string | null;
    corrected_last_out?: string | null;
    status_override?: AttendanceStatus | null;
    reason: string;
  }): Promise<AttendanceCorrection> {
    return api<AttendanceCorrection>("/attendance/corrections", {
      method: "POST",
      body: payload,
    });
  },

  async getDevices(params?: {
    is_active?: boolean;
    page?: number;
    page_size?: number;
  }): Promise<Paginated<AttendanceDevice>> {
    if (isMockMode()) return emptyPage();
    return api<Paginated<AttendanceDevice>>("/attendance/devices", { params });
  },

  async createDevice(payload: {
    serial_number: string;
    name: string;
    location?: string;
    timezone?: string;
    is_active?: boolean;
  }): Promise<AttendanceDevice> {
    return api<AttendanceDevice>("/attendance/devices", {
      method: "POST",
      body: payload,
    });
  },

  async updateDevice(
    id: string,
    payload: Partial<{
      serial_number: string;
      name: string;
      location: string;
      timezone: string;
      is_active: boolean;
    }>,
  ): Promise<AttendanceDevice> {
    return api<AttendanceDevice>(`/attendance/devices/${id}`, {
      method: "PATCH",
      body: payload,
    });
  },

  async getDeviceMappings(params?: {
    device?: string;
    user?: string;
    active_only?: boolean;
    page?: number;
    page_size?: number;
  }): Promise<Paginated<DeviceUserMapping>> {
    if (isMockMode()) return emptyPage();
    return api<Paginated<DeviceUserMapping>>("/attendance/device-mappings", { params });
  },

  async createDeviceMapping(payload: {
    device_id: string;
    pin: string;
    user_id: string;
    start_date?: string;
    end_date?: string | null;
  }): Promise<DeviceUserMapping> {
    return api<DeviceUserMapping>("/attendance/device-mappings", {
      method: "POST",
      body: payload,
    });
  },

  async updateDeviceMapping(
    id: string,
    payload: { pin?: string; start_date?: string; end_date?: string | null },
  ): Promise<DeviceUserMapping> {
    return api<DeviceUserMapping>(`/attendance/device-mappings/${id}`, {
      method: "PATCH",
      body: payload,
    });
  },

  async getUnmappedPunches(params?: {
    page?: number;
    page_size?: number;
  }): Promise<Paginated<UnmappedPunchGroup>> {
    if (isMockMode()) return emptyPage();
    return api<Paginated<UnmappedPunchGroup>>("/attendance/unmapped-punches", { params });
  },

  async recomputeAttendance(payload: {
    date_from: string;
    date_to: string;
    user_id?: string | null;
  }): Promise<RecomputeAttendanceResponse> {
    return api<RecomputeAttendanceResponse>("/attendance/recompute", {
      method: "POST",
      body: payload,
    });
  },
};
