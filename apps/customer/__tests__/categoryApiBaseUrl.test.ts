jest.mock('expo-constants',()=>({__esModule:true,default:{expoConfig:{}}}));
import {resolveApiBaseUrl} from '../src/api/baseUrl';
it('follows Metro’s LAN address for the configured development server',()=>{
 expect(resolveApiBaseUrl('http://192.168.0.202:4000','192.168.1.20:8082',true)).toBe('http://192.168.1.20:4000');
});
it('keeps the hosted API when configured to use it',()=>{
 expect(resolveApiBaseUrl('https://api.gloceries.com','192.168.1.20:8082',true)).toBe('https://api.gloceries.com');
});
