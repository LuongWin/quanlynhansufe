import { ApplicationConfig, LOCALE_ID } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeVi from '@angular/common/locales/vi';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { routes } from './app.routes';
import { errorInterceptor } from './core/interceptors/error.interceptor';
import { jwtInterceptor } from './core/interceptors/jwt.interceptor';
import { provideNgProgressOptions } from 'ngx-progressbar';
import { progressInterceptor } from 'ngx-progressbar/http';
import { provideQuillConfig } from 'ngx-quill/config';
import { SocialAuthServiceConfig, GoogleLoginProvider } from '@abacritt/angularx-social-login';
import { environment } from '../environments/environment';

// Đăng ký dữ liệu ngôn ngữ Tiếng Việt cho toàn bộ Angular App
registerLocaleData(localeVi, 'vi');

export const appConfig: ApplicationConfig = {
  providers: [
    { provide: LOCALE_ID, useValue: 'vi' },
    provideRouter(routes),
    provideHttpClient(
      withInterceptors([jwtInterceptor, errorInterceptor, progressInterceptor])
    ),
    provideNgProgressOptions({
      spinner: false
    }),
    provideQuillConfig({
      theme: 'snow',
      modules: {
        table: true,
        toolbar: {
          container: [
            ['bold', 'italic', 'underline', 'strike'],
            ['blockquote', 'code-block'],
            [{ header: 1 }, { header: 2 }],
            [{ list: 'ordered' }, { list: 'bullet' }],
            [{ script: 'sub' }, { script: 'super' }],
            [{ indent: '-1' }, { indent: '+1' }],
            [{ direction: 'rtl' }],
            [{ size: ['small', false, 'large', 'huge'] }],
            [{ header: [1, 2, 3, 4, 5, 6, false] }],
            [{ color: [] }, { background: [] }],
            [{ font: [] }],
            [{ align: [] }],
            ['clean'],
            ['link', 'image', 'video'],
            ['table']
          ],
          handlers: {
            table: function (this: any) {
              const bang = this.quill?.getModule('table');
              if (!bang) return;
              if (!this.quill.getSelection()) {
                this.quill.focus();
                this.quill.setSelection(this.quill.getLength(), 0);
              }
              bang.insertTable(3, 3);
            }
          }
        }
      }
    }),
    {
      provide: 'SocialAuthServiceConfig',
      useValue: {
        autoLogin: false,
        providers: environment.maUngDungGoogle ? [
          {
            id: GoogleLoginProvider.PROVIDER_ID,
            provider: new GoogleLoginProvider(
              environment.maUngDungGoogle,
              {
                  oneTapEnabled: false
              }
            )
          }
        ] : [],
        onError: (err) => {
          console.error(err);
        }
      } as SocialAuthServiceConfig,
    }
  ]
};
