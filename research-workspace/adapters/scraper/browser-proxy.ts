import { createServer } from 'node:http';
import { connect, type Socket } from 'node:net';
import { publicUrl,resolvePublicIPv4 } from './website.js';

/** HTTPS CONNECT proxy: validates DNS and connects to the pinned public IP.
 * TLS stays end-to-end: passwords/cookies are neither inspected nor logged.
 * Applies to document redirects, subresources and secure WebSocket tunnels. */
export async function createBrowserProxy(){
  const sockets=new Set<Socket>();
  const server=createServer((_req,res)=>{res.writeHead(403);res.end('Only public HTTPS destinations are supported');});
  server.on('connection',socket=>{sockets.add(socket);socket.on('close',()=>sockets.delete(socket));});
  server.on('connect',async(req,client,head)=>{
    client.on('error',()=>{});
    try{
      const target=publicUrl(`https://${req.url}`);
      const address=await resolvePublicIPv4(target.hostname);
      if(client.destroyed)return;
      const upstream=connect({host:address,port:443});sockets.add(upstream);
      upstream.on('close',()=>sockets.delete(upstream));
      const timer=setTimeout(()=>upstream.destroy(),10_000);
      upstream.on('error',()=>client.destroy());client.on('close',()=>upstream.destroy());
      upstream.on('close',()=>{clearTimeout(timer);client.destroy();});
      upstream.on('connect',()=>{
        clearTimeout(timer);client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
        if(head.length)upstream.write(head);client.pipe(upstream);upstream.pipe(client);
      });
    }catch{if(!client.destroyed)client.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');}
  });
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
  const address=server.address();if(!address || typeof address==='string')throw Error('Proxy unavailable');
  return {url:`http://127.0.0.1:${address.port}`,close:async()=>{for(const socket of sockets)socket.destroy();await new Promise<void>(resolve=>server.close(()=>resolve()));}};
}
