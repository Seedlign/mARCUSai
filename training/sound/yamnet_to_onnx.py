"""Turns YAMNet's published weights into the one ONNX file the site uses, with the sound preparation inside.

Needs yamnet.h5 from https://storage.googleapis.com/audioset/yamnet.h5 in this folder. Its SHA-256 is
13c3308955bbfaef262f175ac9c40e47b134573a93984f009220dd7cc12a1744.
Made with Python packages torch 2.11.0, onnx 1.21.0, h5py 3.14.0 and numpy 2.1.1. Other versions can give a file with another SHA-256.
In: 'sound', 15600 values (0.975 s at 16 kHz, -1 to 1). Out: 'scores' (521) and 'summary' (1024 numbers our own model can learn from).
"""
import h5py, numpy as np, torch, torch.nn as nn, torch.nn.functional as F
S = [(1,64),(2,128),(1,128),(2,256),(1,256),(2,512),(1,512),(1,512),(1,512),(1,512),(1,512),(2,1024),(1,1024)]
W = {}
h5py.File('yamnet.h5', 'r').visititems(lambda n, d: W.__setitem__(n.split(':')[0], torch.from_numpy(np.array(d)).float()) if isinstance(d, h5py.Dataset) else None)
w = lambda layer, what: W[f'{layer}/{layer}/{what}']
def mel():
    # Same as tf.signal.linear_to_mel_weight_matrix: 64 triangles, 125 to 7500 Hz, the 0 Hz row left empty.
    m = lambda hz: 1127.0 * np.log1p(np.asarray(hz, np.float64) / 700.0)
    bins, edges = m(np.linspace(0, 8000, 257)[1:])[:, None], np.linspace(m(125.0), m(7500.0), 66)
    lo, mid, hi = edges[:-2], edges[1:-1], edges[2:]
    return np.vstack([np.zeros((1, 64)), np.maximum(0, np.minimum((bins - lo) / (mid - lo), (hi - bins) / (hi - mid)))])
class Yamnet(nn.Module):
    def __init__(s):
        super().__init__()
        n = np.arange(400); hann = 0.5 - 0.5 * np.cos(2 * np.pi * n / 400)
        a = 2 * np.pi * np.outer(np.arange(257), n) / 512
        s.register_buffer('dft', torch.tensor(np.concatenate([np.cos(a), np.sin(a)]) * hann, dtype=torch.float32)[:, None])
        s.register_buffer('mel', torch.tensor(mel(), dtype=torch.float32))
        s.steps = nn.ModuleList()
        def conv(kernel, stride, groups, bn):
            # Batch norm without a scale, folded into the convolution. It doesn't change the answers.
            k = 1 / torch.sqrt(w(bn, 'moving_variance') + 1e-4)
            c = nn.Conv2d(kernel.shape[1] * groups, kernel.shape[0], kernel.shape[2:], stride, groups=groups)
            c.weight.data = kernel * k[:, None, None, None]; c.bias.data = w(bn, 'beta') - w(bn, 'moving_mean') * k
            s.steps.append(c)
        conv(w('layer1/conv', 'kernel').permute(3, 2, 0, 1), 2, 1, 'layer1/conv/bn')
        for i, (stride, _) in enumerate(S, 2):
            d = w(f'layer{i}/depthwise_conv', 'depthwise_kernel').permute(2, 3, 0, 1)
            conv(d, stride, d.shape[0], f'layer{i}/depthwise_conv/bn')
            conv(w(f'layer{i}/pointwise_conv', 'kernel').permute(3, 2, 0, 1), 1, 1, f'layer{i}/pointwise_conv/bn')
        s.last = nn.Linear(1024, 521); s.last.weight.data = w('logits', 'kernel').T; s.last.bias.data = w('logits', 'bias')
    def patches(s, sound):
        y = F.conv1d(sound[None, None], s.dft, stride=160)
        size = torch.sqrt(y[:, :257] ** 2 + y[:, 257:] ** 2)
        return torch.log(size.transpose(1, 2) @ s.mel + 0.001)
    def forward(s, sound):
        x = s.patches(sound)[:, None]
        for c in s.steps:
            if c.kernel_size[0] == 3:
                # TensorFlow's "same" padding: with stride 2 on an even size, only at the end.
                pad = []
                for size in (x.shape[3], x.shape[2]):
                    total = max(0, (-(-size // c.stride[0]) - 1) * c.stride[0] + 3 - size); pad += [total // 2, total - total // 2]
                x = F.pad(x, pad)
            x = F.relu(c(x))
        summary = x.mean((2, 3))
        return torch.sigmoid(s.last(summary))[0], summary[0]
if __name__ == '__main__':
    net = Yamnet().eval()
    torch.onnx.export(net, (torch.zeros(15600),), 'yamnet.onnx', input_names=['sound'], output_names=['scores', 'summary'], opset_version=17, dynamo=False)
    import os; print(os.path.getsize('yamnet.onnx'))
