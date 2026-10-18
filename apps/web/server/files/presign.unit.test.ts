import { describe, expect, it } from 'vitest';
import { presign } from './presign';

describe('SigV4 presigning', () => {
  it('matches the AWS documentation example for a presigned GET', () => {
    // docs.aws.amazon.com/AmazonS3/latest/API/sigv4-query-string-auth.html (example credentials).
    const url = presign({
      method: 'GET',
      host: 'examplebucket.s3.amazonaws.com',
      path: '/test.txt',
      region: 'us-east-1',
      accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
      secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
      expiresSeconds: 86400,
      now: new Date('2013-05-24T00:00:00Z'),
    });
    expect(url).toContain('X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404');
  });
});
