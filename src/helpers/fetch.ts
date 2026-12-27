'use server';

import { HEADER_JUKI_FORWARDED_HOST } from 'config/constants';
import { cookies, headers } from 'next/headers';
import { ContentResponseType, ContentsResponseType, ErrorCode, ErrorResponseType } from 'types';
import { cleanRequest, getAuthorizedRequest } from './commons';

export const get = async <T extends ContentResponseType<any> | ContentsResponseType<any>, >(url: string) => {
  try {
    const headersStore = await headers();
    
    const cookieStore = await cookies();
    
    // the default port is dropped: browsers never send it and the API rejects an origin with a port
    const host = (headersStore.get('host') || '').replace(/:443$/, '');
    const protocol = headersStore.get('x-forwarded-proto') ?? 'https';
    const origin = `${protocol}://${host}`;
    const cookieHeader = cookieStore
      .getAll()
      .map(c => `${c.name}=${c.value}`)
      .join('; ');
    const customHeaders = {
      origin,
      referer: origin + '/',
      [HEADER_JUKI_FORWARDED_HOST]: host,
      Cookie: cookieHeader,
    };
    
    return cleanRequest<T>(
      await getAuthorizedRequest(encodeURI(url), {
        headers: customHeaders,
      }),
    );
  } catch (error) {
    const errorResponse: ErrorResponseType = {
      success: false,
      message: (error as Error)?.message ?? `Error on get "${url}"`,
      errors: [
        {
          code: ErrorCode.ERR500,
          detail: (error as Error)?.message ?? `Error on get "${url}"`,
          message: (error as Error)?.stack ?? `Error on get "${url}" ${error}`,
        },
      ],
    };
    return errorResponse;
  }
};
