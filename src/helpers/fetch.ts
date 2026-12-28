'use server';

import { cookies, headers } from 'next/headers';
import { ContentResponseType, ContentsResponseType } from 'types';
import { getServerRequest } from './commons';

export const get = async <T extends ContentResponseType<any> | ContentsResponseType<any>, >(url: string) => (
  getServerRequest<T>(url, { headers: await headers(), cookies: await cookies() })
);
