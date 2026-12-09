export interface TaoCuocGoiRequest {
  tenPhong: string;
  nguoiTaoId?: string;
}

export interface CuocGoiResponse {
  id: string;
  maPhong: string;
  tenPhong: string;
  trangThai: string;
  ngayTao: string;
  nguoiTaoId?: string;
}

export interface ThanhVienPhong {
  connectionId: string;
  taiKhoanId: string;
  hoTen: string;
  isMicOn: boolean;
  isCamOn: boolean;
}

export interface IceServerConfig {
  urls: string[] | string;
  username?: string;
  credential?: string;
}

export interface WebRtcConfigResponse {
  iceServers: IceServerConfig[];
}

