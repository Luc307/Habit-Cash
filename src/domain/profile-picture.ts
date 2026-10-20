const PREFIX = 'data:image/jpeg;base64,';
export function validProfilePicture(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 200000 && value.startsWith(PREFIX)
    && (value.length - PREFIX.length) % 4 === 0 && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(value);
}
