/**
 * @dcloudio/types 只声明了 uni.request，缺少微信 RequestTask.onChunkReceived 的类型。
 * 这里只声明本项目实际用到的 wx.request 流式能力，不声明其它微信全局对象。
 */
interface WxChunkRequestTask {
  abort(): void;
  onChunkReceived(callback: (result: { data: ArrayBuffer }) => void): void;
}

interface WxChunkRequestSuccess {
  statusCode: number;
  data: string | object | ArrayBuffer;
  header: Record<string, string>;
}

interface WxChunkRequestFail {
  errMsg: string;
  errno?: number;
}

interface WxChunkRequestOptions {
  url: string;
  method?: 'OPTIONS' | 'GET' | 'HEAD' | 'POST' | 'PUT' | 'DELETE' | 'TRACE' | 'CONNECT';
  header?: Record<string, string>;
  data?: string | object | ArrayBuffer;
  timeout?: number;
  enableChunked?: boolean;
  dataType?: 'json' | 'text' | '其他';
  responseType?: 'text' | 'arraybuffer';
  success?: (result: WxChunkRequestSuccess) => void;
  fail?: (result: WxChunkRequestFail) => void;
  complete?: () => void;
}

declare const wx: {
  request(options: WxChunkRequestOptions): WxChunkRequestTask;
};
