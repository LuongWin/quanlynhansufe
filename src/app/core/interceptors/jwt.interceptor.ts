import { HttpInterceptorFn } from '@angular/common/http';

export const jwtInterceptor: HttpInterceptorFn = (req, next) => {
  // Tự động đính kèm HttpOnly Cookies (AccessToken, RefreshToken) vào mọi request
  const clonedReq = req.clone({
    withCredentials: true
  });

  return next(clonedReq);
};
