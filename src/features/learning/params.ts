export function getSingleRouteParam(value: string | string[] | undefined) {
  if (typeof value === 'string' && value.trim()) {
    return value;
  }

  return null;
}

export function getUuidRouteParam(value: string | string[] | undefined) {
  const param = getSingleRouteParam(value);
  if (!param || !isUuid(param)) {
    return null;
  }

  return param;
}

export function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}
